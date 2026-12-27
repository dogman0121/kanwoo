from functools import partial

from botocore.exceptions import ConnectionClosedError, ConnectTimeoutError, EndpointConnectionError, ReadTimeoutError
from celery import shared_task
from dependency_injector.wiring import Provide, inject
from kombu.exceptions import OperationalError

from kanwoo.unit_of_work import UnitOfWork
from kanwoo.logs import runtime_logger as logger

from .entity import ChapterPagesOptimizationStatus
from .repositories import ChapterRepository
from kanwoo.chapter.services.chapter_pages_optimization import ChapterPagesOptimizationService
from kanwoo.chapter.services.chapter_dynamic_light_job import ChapterDynamicLightJobService, ChapterPagesChangedError
from kanwoo.chapter.models import OptimizedPage

MAKE_OPTIMIZE_CHAPTER_PAGES_TASKS_NAME = "kanwoo.chapter.tasks.make_optimize_chapter_pages_tasks"
MAKE_COMPUTE_DYNAMIC_LIGHT_TASKS_NAME = "kanwoo.chapter.tasks.make_compute_dynamic_light_tasks"


def _enqueue_dynamic_light(chapter_id: int, reason: str) -> None:
    result = compute_dynamic_light.delay(chapter_id)
    logger.info(
        "Задача расчёта карт отправлена: chapter_id=%s task_id=%s reason=%s",
        chapter_id, result.id, reason,
    )


@shared_task(autoretry_for=(OperationalError,), retry_backoff=True, max_retries=3)
@inject
def optimize_chapter_pages(
    chapter_id: int,
    *,
    repository: ChapterRepository = Provide["chapter_container.chapter_repo"],
    optimization: ChapterPagesOptimizationService = Provide["chapter_pages_optimization_service"],
    uow: UnitOfWork = Provide["unit_of_work"],
):
    waiting = ChapterPagesOptimizationStatus.WAITING.value
    completed = ChapterPagesOptimizationStatus.COMPLETED.value

    chapter = repository.get_chapter_by_id(chapter_id, public=False)
    if chapter is None:
        return

    if chapter.optimization_status_id == completed:
        pages = [page for page in chapter.pages if isinstance(page, OptimizedPage)]

        if not pages:
            return

        reading_mode = ChapterDynamicLightJobService.get_reading_mode(chapter)
        needs_background = ChapterDynamicLightJobService.needs_background(chapter, reading_mode)
        has_missing_page_maps = any(page.color_map is None for page in pages)

        if needs_background or has_missing_page_maps:
            _enqueue_dynamic_light(chapter_id, "completed_chapter_missing_maps")

        return

    if chapter.optimization_status_id != waiting:
        return

    original_pages = repository.get_chapter_original_pages(chapter.id)
    optimized_pages = {}
    for page in original_pages:
        if page.process_status_id == waiting:
            parts = optimization.optimize_page(page)
            optimized_pages[page.uuid] = parts

    with uow:
        chapter = repository.get_chapter_by_id(chapter_id, public=False, for_update=True)
        if chapter is None or chapter.optimization_status_id != waiting:
            return

        for page in chapter.chapter_pages:
            if page.is_orig and page.process_status_id == waiting and page.uuid not in optimized_pages:
                return

        for page in chapter.chapter_pages:
            if not page.is_orig or page.process_status_id != waiting:
                continue
            page.optimized_pages = optimized_pages[page.uuid]
            page.process_status_id = completed

        chapter.optimization_status_id = completed
        chapter.background_color_map = None
        uow.after_commit(partial(_enqueue_dynamic_light, chapter_id, "optimization_committed"))


@shared_task(
    name="kanwoo.chapter.tasks.compute_dynamic_light",
    autoretry_for=(
        ChapterPagesChangedError, ConnectionClosedError, ConnectTimeoutError,
        EndpointConnectionError, ReadTimeoutError,
    ),
    retry_backoff=True,
    max_retries=3,
)
@inject
def compute_dynamic_light(
    chapter_id: int,
    *,
    service: ChapterDynamicLightJobService = Provide["chapter_container.chapter_dynamic_light_job_service"],
) -> None:
    logger.info(
        "Задание расчёта карт запущено: chapter_id=%s task_id=%s",
        chapter_id, compute_dynamic_light.request.id,
    )
    service.compute(chapter_id)


@shared_task(
    name=MAKE_COMPUTE_DYNAMIC_LIGHT_TASKS_NAME,
    autoretry_for=(OperationalError,),
    retry_backoff=True,
    max_retries=3,
)
@inject
def make_compute_dynamic_light_tasks(
    *,
    repository: ChapterRepository = Provide["chapter_container.chapter_repo"],
) -> None:
    chapter_ids = repository.get_incomplete_dynamic_light_ids()
    logger.info("Найдено глав для расчёта карт: %d", len(chapter_ids))

    for chapter_id in chapter_ids:
        result = compute_dynamic_light.delay(chapter_id)
        logger.info(
            "Задача расчёта карт отправлена: chapter_id=%s task_id=%s",
            chapter_id,
            result.id,
        )

    logger.info("Отправлено задач расчёта карт: %d", len(chapter_ids))


@shared_task(name=MAKE_OPTIMIZE_CHAPTER_PAGES_TASKS_NAME)
@inject
def make_optimize_chapter_pages_tasks(
    *,
    optimization: ChapterPagesOptimizationService = Provide["chapter_pages_optimization_service"],
):
    for chapter_id in optimization.get_waiting_chapter_ids():
        optimize_chapter_pages.delay(chapter_id)
