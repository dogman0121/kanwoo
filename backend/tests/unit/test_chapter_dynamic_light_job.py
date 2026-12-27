from io import BytesIO
from unittest.mock import MagicMock, Mock

import numpy as np
import pytest
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from kanwoo.chapter.models import Chapter, ChapterPage, OptimizedPage
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.chapter.services.chapter_dynamic_light import ChapterDynamicLightService
from kanwoo.chapter.services.chapter_dynamic_light_job import ChapterDynamicLightJobService, ChapterPagesChangedError
from kanwoo.image import Img
from kanwoo.models import BaseModel, FileModel
from kanwoo.translation.entities import ReadingModeEnum
from kanwoo.translation.models import Translation
from kanwoo.unit_of_work import UnitOfWork


@pytest.fixture
def session():
    engine = create_engine("sqlite://")
    tables = [model.__table__ for model in (FileModel, Translation, Chapter, ChapterPage, OptimizedPage)]
    BaseModel.metadata.create_all(engine, tables=tables)
    with Session(engine) as session:
        yield session
    engine.dispose()


def stored_file(key):
    return FileModel(uuid=key, path=f"pages/{key}", mimetype="image/png")


def make_chapter():
    source = ChapterPage(
        file=stored_file("source"), order=1, width=2, height=2, is_orig=True, process_status_id=2,
        optimized_pages=[
            OptimizedPage(file=stored_file(key), order=order, width=2, height=1)
            for order, key in enumerate(["first", "second"])
        ],
    )
    return Chapter(
        id=1, chapter=1, creator_id=1, optimization_status_id=2, main_color="#ABCDEF",
        chapter_pages=[source, ChapterPage(
            file=stored_file("unoptimized"), order=2, width=2, height=1, is_orig=False, process_status_id=2,
        )],
    )


def make_chapter_with_reading_mode(mode_id: int | None) -> Chapter:
    chapter = make_chapter()
    chapter.translation = Translation(manga_id=1, default_reading_mode_id=mode_id)

    return chapter


def make_service(session):
    pixels = {
        "pages/first": np.array([[10, 20]], dtype=np.uint8),
        "pages/second": np.array([[30, 40]], dtype=np.uint8),
    }
    storage = Mock()
    storage.read.side_effect = lambda key: Img.from_pixels_array(pixels[key], output_format="PNG").file
    generator = ChapterDynamicLightService(
        image_factory=None, storage=storage, cell_size=1, cell_shift=0,
        background_width=1, background_edge_window_cells=1,
    )
    return ChapterDynamicLightJobService(ChapterRepository(session), storage, generator, UnitOfWork(session))


def mock_generator(maps):
    generator = Mock()

    def process(pages, reading_mode, *, include_background, **kwargs):
        assert all(isinstance(page, Img) for page in pages)
        return (maps, Mock(bytes=b"computed")) if include_background else maps

    generator.process.side_effect = process
    return generator


def test_compute_persists_only_optimized_page_maps_and_preserves_manual_color(session):
    chapter = make_chapter()
    session.add(chapter)
    session.commit()
    service = make_service(session)

    service.compute(chapter.id)
    service.compute(chapter.id)
    session.expire_all()

    assert [call.args[0] for call in service.storage.read.call_args_list] == [
        "pages/first", "pages/second",
    ]
    assert chapter.main_color == "#ABCDEF"
    assert not hasattr(chapter.chapter_pages[1], "color_map")
    parts = chapter.chapter_pages[0].optimized_pages
    for part in parts:
        with Image.open(BytesIO(part.color_map)) as image:
            assert image.size == (2, 1)
    with Image.open(BytesIO(chapter.background_color_map)) as image:
        expected = np.repeat(np.array([[10, 20], [30, 40]])[:, :, None], 3, axis=2)
        np.testing.assert_array_equal(np.array(image), expected)


def test_compute_keeps_previous_maps_when_s3_read_fails(session):
    chapter = make_chapter()
    chapter.background_color_map = b"previous"
    session.add(chapter)
    session.commit()
    service = make_service(session)
    service.storage.read.side_effect = OSError("read failed")

    with pytest.raises(OSError):
        service.compute(chapter.id)

    session.expire_all()
    assert chapter.background_color_map == b"previous"
    assert chapter.chapter_pages[0].optimized_pages[0].color_map is None


def test_compute_saves_maps_only_after_generation_succeeds_and_retries_after_failure(session):
    chapter = make_chapter()
    session.add(chapter)
    session.commit()
    service = make_service(session)
    generate_background = service.dynamic_light._encode_background_map
    service.dynamic_light._encode_background_map = Mock(side_effect=RuntimeError("background failed"))

    with pytest.raises(RuntimeError, match="background failed"):
        service.compute(chapter.id)

    session.rollback()
    session.expire_all()
    assert all(part.color_map is None for part in chapter.chapter_pages[0].optimized_pages)
    assert chapter.background_color_map is None

    service.dynamic_light._generate_page_map = Mock(wraps=service.dynamic_light._generate_page_map)
    service.dynamic_light._encode_background_map = Mock(wraps=generate_background)
    service.compute(chapter.id)
    session.expire_all()

    assert service.dynamic_light._generate_page_map.call_count == 2
    assert all(part.color_map is not None for part in chapter.chapter_pages[0].optimized_pages)
    assert chapter.background_color_map is not None


def test_compute_preserves_page_maps_when_background_commit_fails(session, monkeypatch):
    chapter = make_chapter()
    session.add(chapter)
    session.commit()
    service = make_service(session)
    commit = session.commit
    commit_calls = 0

    def fail_second_commit():
        nonlocal commit_calls
        commit_calls += 1
        if commit_calls == 2:
            raise RuntimeError("background commit failed")
        commit()

    monkeypatch.setattr(session, "commit", fail_second_commit)

    with pytest.raises(RuntimeError, match="background commit failed"):
        service.compute(chapter.id)

    session.expire_all()
    assert commit_calls == 2
    assert all(part.color_map for part in chapter.chapter_pages[0].optimized_pages)
    assert chapter.background_color_map is None


def test_compute_rolls_back_map_writes_when_commit_fails(session, monkeypatch):
    chapter = make_chapter()
    chapter.background_color_map = b"previous"
    session.add(chapter)
    session.commit()
    service = make_service(session)
    image = Img.from_pixels_array(np.zeros((1, 1, 3), dtype=np.uint8))
    service.dynamic_light = mock_generator([image, image])
    monkeypatch.setattr(session, "commit", Mock(side_effect=RuntimeError("commit failed")))

    with pytest.raises(RuntimeError, match="commit failed"):
        service.compute(chapter.id)

    session.expire_all()
    assert chapter.background_color_map == b"previous"
    assert all(part.color_map is None for part in chapter.chapter_pages[0].optimized_pages)


def test_compute_rejects_results_when_page_order_changed():
    original, changed = make_chapter(), make_chapter()
    changed.chapter_pages[0].optimized_pages.reverse()
    changed.chapter_pages[0].optimized_pages[0].order = 0
    changed.chapter_pages[0].optimized_pages[1].order = 1
    repository = Mock()
    repository.get_chapter_by_id.side_effect = [original, changed]
    generator = mock_generator([Mock(), Mock()])
    storage = Mock()
    storage.read.return_value = Img.from_pixels_array(np.zeros((1, 1, 3), dtype=np.uint8)).file
    service = ChapterDynamicLightJobService(repository, storage, generator, MagicMock())

    with pytest.raises(ChapterPagesChangedError):
        service.compute(1)


def test_compute_rechecks_page_order_before_saving_background():
    original, after_maps, changed = make_chapter(), make_chapter(), make_chapter()
    changed.chapter_pages[0].optimized_pages[0].order = 1
    changed.chapter_pages[0].optimized_pages[1].order = 0
    repository = Mock()
    repository.get_chapter_by_id.side_effect = [original, after_maps, changed]
    generator = mock_generator([Mock(bytes=b"computed"), Mock(bytes=b"computed")])
    storage = Mock()
    storage.read.return_value = Img.from_pixels_array(np.zeros((1, 1, 3), dtype=np.uint8)).file
    service = ChapterDynamicLightJobService(repository, storage, generator, MagicMock())

    with pytest.raises(ChapterPagesChangedError):
        service.compute(1)

    assert all(part.color_map == b"computed" for part in after_maps.chapter_pages[0].optimized_pages)
    assert changed.background_color_map is None
    generator.process.assert_called_once()


@pytest.mark.parametrize("chapter", [None, Chapter(optimization_status_id=1), Chapter(
    optimization_status_id=2, chapter_pages=[],
)])
def test_compute_skips_missing_pending_or_empty_chapter(chapter):
    repository, storage, generator = Mock(), Mock(), Mock()
    repository.get_chapter_by_id.return_value = chapter

    ChapterDynamicLightJobService(repository, storage, generator, MagicMock()).compute(1)

    storage.read.assert_not_called()
    generator.process.assert_not_called()


@pytest.mark.parametrize("background", [None, b"background"])
def test_compute_only_loads_and_processes_pages_without_maps(session, background):
    chapter = make_chapter_with_reading_mode(ReadingModeEnum.HORIZONTAL.value)
    chapter.background_color_map = background
    chapter.chapter_pages[0].optimized_pages[0].color_map = b"first map"

    session.add(chapter)
    session.commit()

    service = make_service(session)
    service.dynamic_light._generate_page_map = Mock(wraps=service.dynamic_light._generate_page_map)
    service.dynamic_light._encode_background_map = Mock(wraps=service.dynamic_light._encode_background_map)

    service.compute(chapter.id)
    service.compute(chapter.id)
    session.expire_all()

    service.storage.read.assert_called_once_with("pages/second")
    service.dynamic_light._generate_page_map.assert_called_once()
    service.dynamic_light._encode_background_map.assert_not_called()

    assert chapter.chapter_pages[0].optimized_pages[0].color_map == b"first map"
    assert chapter.chapter_pages[0].optimized_pages[1].color_map is not None
    assert chapter.background_color_map == background


def test_compute_missing_background_keeps_existing_page_maps(session):
    chapter = make_chapter()
    for part in chapter.chapter_pages[0].optimized_pages:
        part.color_map = b"ready"
    session.add(chapter)
    session.commit()
    service = make_service(session)
    service.dynamic_light._generate_page_map = Mock(wraps=service.dynamic_light._generate_page_map)

    service.compute(chapter.id)
    session.expire_all()

    assert [call.args[0] for call in service.storage.read.call_args_list] == ["pages/first", "pages/second"]
    service.dynamic_light._generate_page_map.assert_not_called()
    assert all(part.color_map == b"ready" for part in chapter.chapter_pages[0].optimized_pages)
    assert chapter.background_color_map is not None


@pytest.mark.parametrize("mode_id, expected", [(None, 20), (1, 20), (2, 30)])
def test_compute_uses_translation_reading_mode_for_missing_page_map(session, mode_id, expected):
    chapter = make_chapter()
    if mode_id is not None:
        chapter.translation = Translation(manga_id=1, default_reading_mode_id=mode_id)
    chapter.background_color_map = b"background"
    chapter.chapter_pages[0].optimized_pages[0].color_map = b"ready"
    session.add(chapter)
    session.commit()
    service = make_service(session)
    service.dynamic_light = ChapterDynamicLightService(None, service.storage, cell_size=2, cell_shift=1)

    service.compute(chapter.id)
    session.expire_all()

    parts = chapter.chapter_pages[0].optimized_pages
    assert parts[0].color_map == b"ready"
    with Image.open(BytesIO(parts[1].color_map)) as image:
        assert image.getpixel((0, 0)) == (expected,) * 3
    assert chapter.background_color_map == b"background"


def test_compute_does_not_replace_maps_completed_by_another_worker():
    original, completed = make_chapter(), make_chapter()
    completed.background_color_map = b"new background"
    for part in completed.chapter_pages[0].optimized_pages:
        part.color_map = b"new page"
    repository = Mock()
    repository.get_chapter_by_id.side_effect = [original, completed]
    storage = Mock()
    storage.read.return_value = Img.from_pixels_array(np.zeros((1, 1, 3), dtype=np.uint8)).file
    generator = mock_generator([Mock(bytes=b"computed"), Mock(bytes=b"computed")])
    service = ChapterDynamicLightJobService(repository, storage, generator, MagicMock())

    service.compute(1)

    assert completed.background_color_map == b"new background"
    assert all(part.color_map == b"new page" for part in completed.chapter_pages[0].optimized_pages)
