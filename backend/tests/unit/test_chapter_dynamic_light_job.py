from io import BytesIO
from unittest.mock import MagicMock, Mock

import numpy as np
import pytest
from PIL import Image
from sqlalchemy import create_engine
from sqlalchemy.orm import Session

from kanwoo.chapter.models import Chapter, ChapterPage, OptimizedPage, Page
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.chapter.services.chapter_dynamic_light import ChapterDynamicLightService
from kanwoo.chapter.services.chapter_dynamic_light_job import ChapterDynamicLightJobService, ChapterPagesChangedError
from kanwoo.image import Img
from kanwoo.models import BaseModel, FileModel
from kanwoo.unit_of_work import UnitOfWork


@pytest.fixture
def session():
    engine = create_engine("sqlite://")
    tables = [model.__table__ for model in (FileModel, Chapter, Page, ChapterPage, OptimizedPage)]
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
        legacy_pages=[Page(uuid="legacy", path="legacy", width=2, height=1, order=0)],
        chapter_pages=[source, ChapterPage(
            file=stored_file("unoptimized"), order=2, width=2, height=1, is_orig=False, process_status_id=2,
        )],
    )


def make_service(session):
    pixels = {
        "pages/first": np.array([[10, 20]], dtype=np.uint8),
        "pages/second": np.array([[30, 40]], dtype=np.uint8),
    }
    storage = Mock()
    storage.read.side_effect = lambda key: Img.from_pixels_array(pixels[key], output_format="PNG").file
    generator = ChapterDynamicLightService(
        image_factory=None, storage=None, cell_size=1, cell_shift=0,
        background_columns=1, background_edge_window_cells=1,
    )
    return ChapterDynamicLightJobService(ChapterRepository(session), storage, generator, UnitOfWork(session))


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
    assert not hasattr(chapter.legacy_pages[0], "color_map")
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


def test_compute_preserves_committed_page_maps_when_background_fails_and_resumes(session):
    chapter = make_chapter()
    session.add(chapter)
    session.commit()
    service = make_service(session)
    generate_background = service.dynamic_light.generate_background_map
    service.dynamic_light.generate_background_map = Mock(side_effect=RuntimeError("background failed"))

    with pytest.raises(RuntimeError, match="background failed"):
        service.compute(chapter.id)

    session.rollback()
    session.expire_all()
    saved_maps = [part.color_map for part in chapter.chapter_pages[0].optimized_pages]
    assert all(saved_maps)
    assert chapter.background_color_map is None

    service.dynamic_light.generate_page_maps = Mock(wraps=service.dynamic_light.generate_page_maps)
    service.dynamic_light.generate_background_map = Mock(wraps=generate_background)
    service.compute(chapter.id)
    session.expire_all()

    service.dynamic_light.generate_page_maps.assert_not_called()
    assert [part.color_map for part in chapter.chapter_pages[0].optimized_pages] == saved_maps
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
    service.dynamic_light = Mock()
    image = Img.from_pixels_array(np.zeros((1, 1, 3), dtype=np.uint8))
    service.dynamic_light.generate_page_maps.return_value = [image, image]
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
    generator = Mock()
    generator.generate_page_maps.return_value = [Mock(), Mock()]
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
    generator = Mock()
    generator.generate_page_maps.return_value = [Mock(bytes=b"computed"), Mock(bytes=b"computed")]
    storage = Mock()
    storage.read.return_value = Img.from_pixels_array(np.zeros((1, 1, 3), dtype=np.uint8)).file
    service = ChapterDynamicLightJobService(repository, storage, generator, MagicMock())

    with pytest.raises(ChapterPagesChangedError):
        service.compute(1)

    assert all(part.color_map == b"computed" for part in after_maps.chapter_pages[0].optimized_pages)
    assert changed.background_color_map is None
    generator.generate_background_map.assert_called_once()


@pytest.mark.parametrize("chapter", [None, Chapter(optimization_status_id=1), Chapter(
    optimization_status_id=2, chapter_pages=[], legacy_pages=[],
)])
def test_compute_skips_missing_pending_or_empty_chapter(chapter):
    repository, storage, generator = Mock(), Mock(), Mock()
    repository.get_chapter_by_id.return_value = chapter

    ChapterDynamicLightJobService(repository, storage, generator, MagicMock()).compute(1)

    storage.read.assert_not_called()
    generator.generate_page_maps.assert_not_called()
    generator.generate_background_map.assert_not_called()


def test_compute_only_loads_and_processes_pages_without_maps(session):
    chapter = make_chapter()
    chapter.background_color_map = b"background"
    chapter.chapter_pages[0].optimized_pages[0].color_map = b"first map"
    session.add(chapter)
    session.commit()
    service = make_service(session)
    service.dynamic_light.generate_page_maps = Mock(wraps=service.dynamic_light.generate_page_maps)
    service.dynamic_light.generate_background_map = Mock(wraps=service.dynamic_light.generate_background_map)

    service.compute(chapter.id)
    session.expire_all()

    service.storage.read.assert_called_once_with("pages/second")
    assert len(service.dynamic_light.generate_page_maps.call_args.args[0]) == 1
    service.dynamic_light.generate_background_map.assert_not_called()
    assert chapter.chapter_pages[0].optimized_pages[0].color_map == b"first map"
    assert chapter.chapter_pages[0].optimized_pages[1].color_map is not None
    assert chapter.background_color_map == b"background"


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


def test_compute_does_not_replace_maps_completed_by_another_worker():
    original, completed = make_chapter(), make_chapter()
    completed.background_color_map = b"new background"
    for part in completed.chapter_pages[0].optimized_pages:
        part.color_map = b"new page"
    repository = Mock()
    repository.get_chapter_by_id.side_effect = [original, completed]
    storage = Mock()
    storage.read.return_value = Img.from_pixels_array(np.zeros((1, 1, 3), dtype=np.uint8)).file
    generator = Mock()
    generator.generate_page_maps.return_value = [Mock(bytes=b"computed"), Mock(bytes=b"computed")]
    service = ChapterDynamicLightJobService(repository, storage, generator, MagicMock())

    service.compute(1)

    assert completed.background_color_map == b"new background"
    assert all(part.color_map == b"new page" for part in completed.chapter_pages[0].optimized_pages)
