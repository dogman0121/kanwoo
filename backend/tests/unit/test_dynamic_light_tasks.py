from unittest.mock import Mock

import pytest
from celery import Celery

from kanwoo.celery import setup_cron_tasks
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.chapter.tasks import (
    MAKE_COMPUTE_DYNAMIC_LIGHT_TASKS_NAME, compute_dynamic_light,
    make_compute_dynamic_light_tasks, optimize_chapter_pages,
)
from kanwoo.unit_of_work import UnitOfWork
from kanwoo.translation.entities import ReadingModeEnum

from .test_chapter_dynamic_light_job import make_chapter, make_chapter_with_reading_mode, session


def prepare_optimization(session):
    chapter = make_chapter()
    chapter.optimization_status_id = 1
    source = chapter.chapter_pages[0]
    source.process_status_id = 1
    parts = list(source.optimized_pages)
    source.optimized_pages = []
    session.add(chapter)
    session.commit()
    optimization = Mock()
    optimization.optimize_page.return_value = parts
    return chapter, optimization


def test_optimization_enqueues_dynamic_light_after_commit(session, monkeypatch):
    chapter, optimization = prepare_optimization(session)
    transaction_states = []
    def enqueue_task(chapter_id):
        transaction_states.append(session.in_transaction())
        return Mock(id="after-commit-task")

    enqueue = Mock(side_effect=enqueue_task)
    monkeypatch.setattr(compute_dynamic_light, "delay", enqueue)

    optimize_chapter_pages.run(
        chapter.id, repository=ChapterRepository(session), optimization=optimization, uow=UnitOfWork(session),
    )

    enqueue.assert_called_once_with(1)
    assert transaction_states == [False]
    assert chapter.optimization_status_id == 2
    assert len(chapter.chapter_pages[0].optimized_pages) == 2


def test_failed_optimization_commit_does_not_enqueue_dynamic_light(session, monkeypatch):
    chapter, optimization = prepare_optimization(session)
    enqueue = Mock()
    monkeypatch.setattr(compute_dynamic_light, "delay", enqueue)
    monkeypatch.setattr(session, "commit", Mock(side_effect=RuntimeError("commit failed")))

    with pytest.raises(RuntimeError, match="commit failed"):
        optimize_chapter_pages.run(
            chapter.id, repository=ChapterRepository(session), optimization=optimization, uow=UnitOfWork(session),
        )

    enqueue.assert_not_called()
    assert chapter.optimization_status_id == 1


def test_completed_optimization_can_enqueue_missing_maps_without_reoptimizing(session, monkeypatch):
    chapter = make_chapter()
    session.add(chapter)
    session.commit()
    enqueue, optimization = Mock(), Mock()
    monkeypatch.setattr(compute_dynamic_light, "delay", enqueue)

    optimize_chapter_pages.run(
        chapter.id, repository=ChapterRepository(session), optimization=optimization, uow=UnitOfWork(session),
    )

    enqueue.assert_called_once_with(1)
    optimization.optimize_page.assert_not_called()


def test_compute_task_delegates_to_job_service():
    service = Mock()

    compute_dynamic_light.run(7, service=service)

    service.compute.assert_called_once_with(7)


@pytest.mark.parametrize("missing_page_map", [False, True])
def test_completed_horizontal_optimization_only_enqueues_missing_page_maps(session, monkeypatch, missing_page_map):
    chapter = make_chapter_with_reading_mode(ReadingModeEnum.HORIZONTAL.value)

    for part in chapter.chapter_pages[0].optimized_pages:
        part.color_map = b"ready"

    if missing_page_map:
        chapter.chapter_pages[0].optimized_pages[0].color_map = None

    session.add(chapter)
    session.commit()

    enqueue, optimization = Mock(), Mock()
    monkeypatch.setattr(compute_dynamic_light, "delay", enqueue)

    optimize_chapter_pages.run(
        chapter.id, repository=ChapterRepository(session), optimization=optimization, uow=UnitOfWork(session),
    )

    if missing_page_map:
        enqueue.assert_called_once_with(chapter.id)
    else:
        enqueue.assert_not_called()

    optimization.optimize_page.assert_not_called()
    assert chapter.background_color_map is None


def test_cron_enqueues_all_chapters_with_missing_dynamic_light(monkeypatch, caplog):
    repository = Mock()
    repository.get_incomplete_dynamic_light_ids.return_value = [7, 9]
    enqueue = Mock(side_effect=[Mock(id="task-7"), Mock(id="task-9")])
    monkeypatch.setattr(compute_dynamic_light, "delay", enqueue)

    make_compute_dynamic_light_tasks.run(repository=repository)

    assert [call.args[0] for call in enqueue.call_args_list] == [7, 9]
    assert "Найдено глав для расчёта карт: 2" in caplog.text
    assert "chapter_id=7 task_id=task-7" in caplog.text
    assert "chapter_id=9 task_id=task-9" in caplog.text
    assert "Отправлено задач расчёта карт: 2" in caplog.text


def test_cron_does_not_enqueue_completed_maps(monkeypatch, caplog):
    repository = Mock()
    repository.get_incomplete_dynamic_light_ids.return_value = []
    enqueue = Mock()
    monkeypatch.setattr(compute_dynamic_light, "delay", enqueue)

    make_compute_dynamic_light_tasks.run(repository=repository)

    enqueue.assert_not_called()
    assert "Найдено глав для расчёта карт: 0" in caplog.text
    assert "Отправлено задач расчёта карт: 0" in caplog.text


def test_dynamic_light_recovery_runs_hourly():
    with Celery("dynamic-light-cron-test", set_as_current=False) as app:
        setup_cron_tasks(app)
        app.config_from_object({"broker_url": "memory://"}, force=True)

        entry = app.conf.beat_schedule["compute-missing-dynamic-light-hourly"]

        assert entry["task"] == MAKE_COMPUTE_DYNAMIC_LIGHT_TASKS_NAME
        assert entry["schedule"] == 3600
        assert "optimize-waiting-chapters-hourly" in app.conf.beat_schedule
