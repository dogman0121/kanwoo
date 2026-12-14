from io import BytesIO

import numpy as np
import pytest
from PIL import Image, UnidentifiedImageError

from kanwoo.chapter.services import chapter_dynamic_light
from kanwoo.chapter.services.chapter_dynamic_light import ChapterDynamicLightService
from kanwoo.chapter.services.chapter_dynamic_light import const
from kanwoo.image import Img
from kanwoo.entities import File


def test_from_pixels_array_returns_lossless_png():
    pixels = np.array([[[1, 2, 3], [250, 128, 0]]], dtype=np.uint8)

    image = Img.from_pixels_array(pixels, filename="sample.jpg", output_format="PNG")

    assert image.filename == "sample.png"
    assert (image.width, image.height) == (2, 1)
    assert image.content_type == "image/png"
    with Image.open(BytesIO(image.bytes)) as decoded:
        assert decoded.format == "PNG"
        np.testing.assert_array_equal(np.array(decoded), pixels)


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


def test_merge_pages_stacks_images_with_different_sizes():
    first = Img.from_pixels_array(np.full((1, 3, 3), 20, dtype=np.uint8))
    second = Img.from_pixels_array(np.full((2, 2, 3), 80, dtype=np.uint8))
    service = ChapterDynamicLightService(image_factory=None, storage=None)

    with service._merge_pages([first, second]) as image:
        assert image.size == (3, 3)
        expected = np.array([
            [[20] * 3, [20] * 3, [20] * 3],
            [[80] * 3, [80] * 3, [0] * 3],
            [[80] * 3, [80] * 3, [0] * 3],
        ], dtype=np.uint8)
        np.testing.assert_array_equal(np.array(image), expected)


@pytest.mark.parametrize("failure", [None, "open", "paste"])
def test_merge_pages_closes_sources_and_streams_and_cleans_canvas_on_failure(monkeypatch, failure):
    pages = [
        Img.from_pixels_array(np.full((1, 2, 3), value, dtype=np.uint8), output_format="PNG")
        for value in (20, 80)
    ]
    streams, sources, canvases = [], [], []
    open_image, new_image, paste_image = Image.open, Image.new, Image.Image.paste

    def tracked_stream(data):
        stream = BytesIO(data)
        streams.append(stream)
        return stream

    def tracked_open(stream):
        # Retain references to prove explicit cleanup, independently of garbage collection.
        assert all(previous.closed for previous in streams[:-1])
        for previous in sources:
            with pytest.raises(ValueError, match="closed image"):
                previous.getpixel((0, 0))
        if failure == "open" and len(streams) == 2:
            raise OSError("open failed")
        image = open_image(stream)
        sources.append(image)
        return image

    def tracked_new(*args, **kwargs):
        image = new_image(*args, **kwargs)
        canvases.append(image)
        return image

    def tracked_paste(image, source, *args, **kwargs):
        if failure == "paste" and len(sources) == 2:
            raise OSError("paste failed")
        return paste_image(image, source, *args, **kwargs)

    monkeypatch.setattr(chapter_dynamic_light, "BytesIO", tracked_stream)
    monkeypatch.setattr(Image, "open", tracked_open)
    monkeypatch.setattr(Image, "new", tracked_new)
    monkeypatch.setattr(Image.Image, "paste", tracked_paste)
    service = ChapterDynamicLightService(image_factory=None, storage=None)

    if failure:
        with pytest.raises(OSError, match=f"{failure} failed"):
            service._merge_pages(pages)
        with pytest.raises(ValueError, match="closed image"):
            canvases[0].getpixel((0, 0))
    else:
        merged = service._merge_pages(pages)
        try:
            assert merged.size == (2, 2)
            assert merged.getpixel((0, 0)) == (20, 20, 20)
            assert merged.getpixel((0, 1)) == (80, 80, 80)
        finally:
            merged.close()

    assert len(streams) == 2
    assert all(stream.closed for stream in streams)
    for source in sources:
        with pytest.raises(ValueError, match="closed image"):
            source.getpixel((0, 0))


def test_background_uses_shifted_edge_windows_from_all_pages():
    pixels = np.repeat(
        np.array([10, 30, 50, 70, 90, 110, 130], dtype=np.uint8)[None, :, None],
        3, axis=2,
    )
    pages = list(map(Img.from_pixels_array, [pixels, pixels + 20]))
    service = ChapterDynamicLightService(
        image_factory=None, storage=None, cell_size=2, cell_shift=1,
        background_columns=1, background_edge_window_cells=2,
    )

    mask = service._generate_page_background_map(pages)

    assert mask.filename == "background_mask.webp"
    assert mask.content_type == "image/webp"
    assert (mask.width, mask.height) == (2, 2)
    with Image.open(BytesIO(mask.bytes)) as image:
        # Две левые ячейки охватывают 3 пикселя, две правые — 4 пикселя.
        expected = np.repeat(np.array([[30, 100], [50, 120]])[:, :, None], 3, axis=2)
        np.testing.assert_array_equal(np.array(image), expected)


@pytest.mark.parametrize("conversion_fails", [False, True])
def test_background_closes_merged_canvas_even_when_numpy_conversion_fails(monkeypatch, conversion_fails):
    canvas = Image.new("RGB", (2, 2), (20, 20, 20))
    service = ChapterDynamicLightService(image_factory=None, storage=None)
    monkeypatch.setattr(service, "_merge_pages", lambda pages: canvas)

    if conversion_fails:
        def fail_conversion(image):
            raise MemoryError("array allocation failed")

        monkeypatch.setattr(chapter_dynamic_light.np, "array", fail_conversion)
        with pytest.raises(MemoryError, match="array allocation failed"):
            service.generate_background_map([])
    else:
        service.generate_background_map([])

    with pytest.raises(ValueError, match="closed image"):
        canvas.getpixel((0, 0))


def test_background_groups_similar_colors_before_applying_frequency_weights():
    pixels = np.array([[
        [240, 244, 248], [244, 248, 252], [248, 252, 240],
        [0, 0, 0], [0, 0, 0],
    ]], dtype=np.uint8)
    page = Img.from_pixels_array(pixels)
    service = ChapterDynamicLightService(
        image_factory=None, storage=None, cell_size=5, cell_shift=0,
        background_columns=1, background_edge_window_cells=4,
        background_color_bin_size=16,
        background_color_frequency_weight_func=lambda frequency: frequency ** 2,
    )

    mask = service._generate_page_background_map([page])

    with Image.open(BytesIO(mask.bytes)) as image:
        np.testing.assert_array_equal(np.array(image), [[[168, 171, 170]] * 2])


def test_background_smooths_across_page_seam_with_weights_for_each_layer_position():
    pages = list(map(
        lambda value: Img.from_pixels_array(np.full((1, 1, 3), value, dtype=np.uint8)),
        [0, 100],
    ))
    service = ChapterDynamicLightService(
        image_factory=None, storage=None, cell_size=1, cell_shift=0,
        background_columns=3, background_edge_window_cells=1,
        previous_layer_weight_func=const(2),
        top_layer_weight_func=lambda position: position,
        bottom_layer_weight_func=lambda position: 3 * position,
    )

    mask = service._generate_page_background_map(pages)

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
        background_columns=1, background_edge_window_cells=1,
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
