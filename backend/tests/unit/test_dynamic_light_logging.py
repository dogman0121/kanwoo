from unittest.mock import MagicMock, Mock

import pytest

from kanwoo.chapter.services.chapter_dynamic_light_job import ChapterDynamicLightJobService
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.chapter.tasks import compute_dynamic_light, optimize_chapter_pages
from kanwoo.unit_of_work import UnitOfWork

from .test_chapter_dynamic_light_job import make_chapter, make_service, session
from .test_dynamic_light_tasks import prepare_optimization


@pytest.mark.parametrize("state, reason", [
    ("missing", "chapter_missing"),
    ("waiting", "optimization_not_completed"),
    ("empty", "no_optimized_pages"),
    ("complete", "maps_complete"),
])
def test_compute_logs_why_chapter_is_skipped(state, reason, caplog):
    chapter = make_chapter()
    if state == "missing":
        chapter = None
    elif state == "waiting":
        chapter.optimization_status_id = 1
    elif state == "empty":
        chapter.chapter_pages[0].is_orig = False
    else:
        chapter.background_color_map = b"ready"
        for page in chapter.chapter_pages[0].optimized_pages:
            page.color_map = b"ready"

    repository, storage, generator = Mock(), Mock(), Mock()
    repository.get_chapter_by_id.return_value = chapter
    service = ChapterDynamicLightJobService(repository, storage, generator, MagicMock())

    service.compute(1)

    assert f"chapter_id=1 reason={reason}" in caplog.text
    storage.read.assert_not_called()
    generator.process.assert_not_called()
    if state == "empty":
        assert "source_pages=2 original_pages=0 completed_original_pages=0 optimized_pages=0" in caplog.text


def test_missing_background_logs_vertical_calculation_and_save(session, caplog):
    chapter = make_chapter()
    for page in chapter.chapter_pages[0].optimized_pages:
        page.color_map = b"ready"
    session.add(chapter)
    session.commit()
    service = make_service(session)

    compute_dynamic_light.run(chapter.id, service=service)
    session.expire_all()

    assert "Задание расчёта карт запущено: chapter_id=1" in caplog.text
    assert "optimization_status_id=2" in caplog.text
    assert "optimized_pages=2 background_missing=True missing_page_maps=0" in caplog.text
    assert "chapter_id=1 reading_mode=VERTICAL include_background=True" in caplog.text
    assert "chapter_id=1 page_maps=0 background_generated=True" in caplog.text
    assert "Сохранение карты фона завершено: chapter_id=1 chapter_available=True" in caplog.text
    assert chapter.background_color_map is not None
    assert all(page.color_map == b"ready" for page in chapter.chapter_pages[0].optimized_pages)


def test_optimization_commit_then_dynamic_light_saves_maps(session, monkeypatch, caplog):
    chapter, optimization = prepare_optimization(session)
    service = make_service(session)

    def run_after_commit(chapter_id):
        assert not session.in_transaction()
        compute_dynamic_light.run(chapter_id, service=service)
        return Mock(id="computed-after-commit")

    monkeypatch.setattr(compute_dynamic_light, "delay", Mock(side_effect=run_after_commit))

    optimize_chapter_pages.run(
        chapter.id, repository=ChapterRepository(session), optimization=optimization,
        uow=UnitOfWork(session),
    )
    session.expire_all()

    assert chapter.optimization_status_id == 2
    assert chapter.background_color_map is not None
    assert all(page.color_map is not None for page in chapter.chapter_pages[0].optimized_pages)
    assert "reading_mode=VERTICAL include_background=True" in caplog.text
    assert "page_maps=2 background_generated=True" in caplog.text
    assert "chapter_id=1 task_id=computed-after-commit reason=optimization_committed" in caplog.text
