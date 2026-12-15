from io import BytesIO
import weakref

import numpy as np
import pytest
from PIL import Image, UnidentifiedImageError

import kanwoo.image as image_module
from kanwoo.chapter.services.chapter_dynamic_light import ChapterDynamicLightService
from kanwoo.chapter.services.chapter_dynamic_light import const
from kanwoo.chapter.services.chapter_dynamic_light import VirtualVerticalStack
from kanwoo.image import Img
from kanwoo.entities import File
from kanwoo.translation.entities import ReadingModeEnum


def test_from_pixels_array_returns_lossless_png():
    pixels = np.array([[[1, 2, 3], [250, 128, 0]]], dtype=np.uint8)

    image = Img.from_pixels_array(pixels, filename="sample.jpg", output_format="PNG")

    assert image.filename == "sample.png"
    assert (image.width, image.height) == (2, 1)
    assert image.content_type == "image/png"
    with Image.open(BytesIO(image.bytes)) as decoded:
        assert decoded.format == "PNG"
        np.testing.assert_array_equal(np.array(decoded), pixels)


@pytest.mark.parametrize("pixels, expected", [
    ([[10, 20]], [[[10, 10, 10], [20, 20, 20]]]),
    ([[[1, 2, 3], [4, 5, 6]]], [[[1, 2, 3], [4, 5, 6]]]),
    ([[[1, 2, 3, 0], [4, 5, 6, 255]]], [[[1, 2, 3], [4, 5, 6]]]),
])
def test_to_pixels_array_returns_independent_rgb_pixels(pixels, expected):
    image = Img.from_pixels_array(np.array(pixels, dtype=np.uint8), output_format="PNG")

    actual = image.to_pixels_array()

    np.testing.assert_array_equal(actual, expected)
    assert actual.dtype == np.uint8
    assert actual.flags.owndata
    assert actual.flags.writeable
    assert not np.shares_memory(actual, image.to_pixels_array())


def test_page_mask_averages_shifted_cells_and_converts_grayscale_to_rgb():
    pixels = np.array([[1, 10, 21], [30, 40, 51], [61, 70, 81]], dtype=np.uint8)
    page = Img.from_pixels_array(pixels, filename="chapter.png", output_format="PNG")
    service = ChapterDynamicLightService(
        image_factory=None,
        storage=None,
        cell_size=2,
        cell_shift=1,
    )

    mask = service._generate_page_map(page)

    expected = np.repeat(
        np.array([[1, 15], [45, 60]], dtype=np.uint8)[:, :, None], 3, axis=2
    )
    assert (mask.width, mask.height) == (2, 2)
    assert mask.filename == "chapter_mask.webp"
    assert mask.content_type == "image/webp"
    with Image.open(BytesIO(mask.bytes)) as decoded:
        assert decoded.format == "WEBP"
        assert decoded.mode == "RGB"
        np.testing.assert_array_equal(np.array(decoded), expected)


def test_background_uses_shifted_edge_windows_from_all_pages():
    pixels = np.repeat(
        np.array([10, 30, 50, 70, 90, 110, 130], dtype=np.uint8)[None, :, None],
        3, axis=2,
    )
    pages = list(map(Img.from_pixels_array, [pixels, pixels + 20]))
    service = ChapterDynamicLightService(
        image_factory=None, storage=None, cell_size=2, cell_shift=1,
        background_width=1, background_edge_window_cells=2,
    )

    mask = service.generate_background_map(pages)

    assert mask.filename == "background_mask.webp"
    assert mask.content_type == "image/webp"
    assert (mask.width, mask.height) == (2, 2)
    with Image.open(BytesIO(mask.bytes)) as image:
        # Две левые ячейки охватывают 3 пикселя, две правые — 4 пикселя.
        expected = np.repeat(np.array([[30, 100], [50, 120]])[:, :, None], 3, axis=2)
        np.testing.assert_array_equal(np.array(image), expected)


def test_background_groups_similar_colors_before_applying_frequency_weights():
    pixels = np.array([[
        [240, 244, 248], [244, 248, 252], [248, 252, 240],
        [0, 0, 0], [0, 0, 0],
    ]], dtype=np.uint8)
    page = Img.from_pixels_array(pixels)
    service = ChapterDynamicLightService(
        image_factory=None, storage=None, cell_size=5, cell_shift=0,
        background_width=1, background_edge_window_cells=4,
        background_color_bin_size=16,
        background_color_frequency_weight_func=lambda frequency: frequency ** 2,
    )

    mask = service.generate_background_map([page])

    with Image.open(BytesIO(mask.bytes)) as image:
        np.testing.assert_array_equal(np.array(image), [[[168, 171, 170]] * 2])


def test_background_smooths_across_page_seam_with_weights_for_each_layer_position():
    pages = list(map(
        lambda value: Img.from_pixels_array(np.full((1, 1, 3), value, dtype=np.uint8)),
        [0, 100],
    ))
    service = ChapterDynamicLightService(
        image_factory=None, storage=None, cell_size=1, cell_shift=0,
        background_width=3, background_edge_window_cells=1,
        previous_layer_weight_func=const(2),
        top_layer_weight_func=lambda position: position,
        bottom_layer_weight_func=lambda position: 3 * position,
    )

    mask = service.generate_background_map(pages)

    with Image.open(BytesIO(mask.bytes)) as image:
        expected = np.repeat(np.array([
            [62, 37, 0, 0, 37, 62],
            [79, 87, 100, 100, 87, 79],
        ])[:, :, None], 3, axis=2)
        np.testing.assert_array_equal(np.array(image), expected)


def test_from_file_preserves_original_data_and_reads_dimensions():
    original = Img.from_pixels_array(np.full((2, 3, 3), 42, dtype=np.uint8), output_format="PNG")

    image = Img.from_file(original.file)

    assert (image.width, image.height) == (3, 2)
    assert image.filename == original.filename
    assert image.content_type == original.content_type
    assert image.bytes == original.bytes


def test_from_file_rejects_invalid_image():
    with pytest.raises(UnidentifiedImageError):
        Img.from_file(File("invalid.png", "image/png", b"invalid"))


def test_process_returns_ordered_page_masks_and_background_for_all_pages():
    page_pixels = [
        np.array([[10, 20], [30, 40]], dtype=np.uint8),
        np.array([[50, 60]], dtype=np.uint8),
    ]
    pages = [
        Img.from_pixels_array(pixels, filename=f"page_{index}.png", output_format="PNG")
        for index, pixels in enumerate(page_pixels)
    ]
    service = ChapterDynamicLightService(
        image_factory=None, storage=None, cell_size=1, cell_shift=0,
        background_width=1, background_edge_window_cells=1,
    )

    page_masks, background_mask = service.process(pages)

    assert len(page_masks) == len(pages)
    for index, (mask, pixels) in enumerate(zip(page_masks, page_pixels, strict=True)):
        assert mask.filename == f"page_{index}_mask.webp"
        assert mask.content_type == "image/webp"

        with Image.open(BytesIO(mask.bytes)) as image:
            expected = np.repeat(pixels[:, :, None], 3, axis=2)
            np.testing.assert_array_equal(np.array(image), expected)

    assert background_mask.filename == "background_mask.webp"
    assert background_mask.content_type == "image/webp"

    with Image.open(BytesIO(background_mask.bytes)) as image:
        expected = np.repeat(np.array([[10, 20], [30, 40], [50, 60]])[:, :, None], 3, axis=2)
        np.testing.assert_array_equal(np.array(image), expected)


def test_virtual_stack_blocks_share_memory_and_index_across_seams():
    first = np.arange(18).reshape(2, 3, 3)
    second = np.arange(18, 45).reshape(3, 3, 3)
    stack = VirtualVerticalStack(first, second)

    assert stack[2, 1][0] == second[0, 1, 0]
    np.testing.assert_array_equal(stack[-1], second[-1])
    blocks = list(stack.iter_blocks(1, 4, 1, 3))
    assert np.shares_memory(blocks[0], first)
    assert np.shares_memory(blocks[1], second)
    np.testing.assert_array_equal(np.concatenate(blocks), np.concatenate((first, second))[1:4, 1:3])
    with pytest.raises(IndexError):
        stack[5]


@pytest.mark.parametrize("mode, expected", [
    (ReadingModeEnum.VERTICAL, [[10, 55], [55, 150], [150, 200]]),
    (ReadingModeEnum.HORIZONTAL, [[10, 10], [100, 100], [200, 200]]),
])
def test_page_maps_use_neighbours_only_in_vertical_mode(mode, expected):
    pages = [Img.from_pixels_array(np.full((2, 2, 3), value, dtype=np.uint8)) for value in (10, 100, 200)]
    service = ChapterDynamicLightService(None, None, cell_size=2, cell_shift=1)

    maps = service.process(pages, mode, include_background=False)

    assert isinstance(maps, list)
    for mask, rows in zip(maps, expected, strict=True):
        with Image.open(BytesIO(mask.bytes)) as image:
            np.testing.assert_array_equal(np.array(image), np.broadcast_to(np.array(rows)[:, None, None], (2, 2, 3)))


def test_vertical_map_reads_entire_last_cell_from_next_page():
    pages = [Img.from_pixels_array(np.full((height, 2, 3), value, dtype=np.uint8))
             for height, value in ((4, 0), (10, 100))]
    service = ChapterDynamicLightService(None, None, cell_size=5, cell_shift=2)

    maps = service.process(pages, ReadingModeEnum.VERTICAL, include_background=False)

    with Image.open(BytesIO(maps[0].bytes)) as image:
        np.testing.assert_array_equal(np.array(image)[:, 0, 0], [0, 80])


def test_streaming_background_matches_canvas_for_short_pages_and_different_widths():
    rng = np.random.default_rng(42)
    arrays = [rng.integers(0, 256, (height, width, 3), dtype=np.uint8)
              for height, width in ((1, 8), (2, 3), (1, 5), (1, 2), (4, 7))]
    pages = [Img.from_pixels_array(pixels, output_format="PNG") for pixels in arrays]
    service = ChapterDynamicLightService(None, None, cell_size=5, cell_shift=2, background_width=3,
                                         background_edge_window_cells=1,
                                         background_color_frequency_weight_func=lambda frequency: frequency ** 2)
    canvas = np.zeros((sum(len(pixels) for pixels in arrays), 8, 3), dtype=np.uint8)
    offset = 0
    for pixels in arrays:
        canvas[offset:offset + len(pixels), :pixels.shape[1]] = pixels
        offset += len(pixels)

    expected = service.generate_background_map([Img.from_pixels_array(canvas, output_format="PNG")])
    _, actual = service.process(pages)

    with Image.open(BytesIO(expected.bytes)) as left, Image.open(BytesIO(actual.bytes)) as right:
        np.testing.assert_array_equal(np.array(left), np.array(right))


def test_process_decodes_each_page_once_and_retains_at_most_three_arrays(monkeypatch):
    references = []
    decoded_pages = []
    service = ChapterDynamicLightService(None, None, cell_size=2, cell_shift=1)
    to_pixels_array = Img.to_pixels_array

    def tracked_open(page):
        assert sum(reference() is not None for reference in references) < 3
        decoded_pages.append(page.filename)
        pixels = to_pixels_array(page)
        references.append(weakref.ref(pixels))
        return pixels

    pages = [Img.from_pixels_array(np.full((3, 2, 3), index, dtype=np.uint8), filename=f"{index}.webp")
             for index in range(8)]
    monkeypatch.setattr(Img, "to_pixels_array", tracked_open)
    maps, background = service.process(pages, ReadingModeEnum.VERTICAL)

    assert len(maps) == len(references) == 8
    assert decoded_pages == [page.filename for page in pages]
    assert background is not None
    assert background.width == 2 * service.background_width
    assert all(reference() is None for reference in references)


@pytest.mark.parametrize("failure", [None, "open", "convert", "array"])
def test_process_closes_image_resources_on_success_and_failure(monkeypatch, failure):
    page = Img.from_pixels_array(np.full((2, 2, 3), 42, dtype=np.uint8))
    streams, images = [], []
    open_image = Image.open

    def tracked_stream(data):
        stream = BytesIO(data)
        streams.append(stream)
        return stream

    def tracked_open(stream):
        if failure == "open":
            raise OSError("open failed")
        image = open_image(stream)
        images.append(image)
        return image

    def fail(*args, **kwargs):
        raise OSError(f"{failure} failed")

    monkeypatch.setattr(image_module, "BytesIO", tracked_stream)
    monkeypatch.setattr(Image, "open", tracked_open)
    if failure == "convert":
        monkeypatch.setattr(Image.Image, "convert", fail)
    elif failure == "array":
        monkeypatch.setattr(image_module.np, "array", fail)
    service = ChapterDynamicLightService(None, None)

    if failure:
        with pytest.raises(OSError, match=f"{failure} failed"):
            service.process([page])
    else:
        service.process([page])

    assert all(stream.closed for stream in streams)
    for image in images:
        with pytest.raises(ValueError, match="closed image"):
            image.getpixel((0, 0))


@pytest.mark.parametrize("pages", [[], ()])
@pytest.mark.parametrize("include_background", [False, True])
def test_process_empty_input(pages, include_background):
    expected = ([], None) if include_background else []
    assert ChapterDynamicLightService(None, None).process(pages, include_background=include_background) == expected
