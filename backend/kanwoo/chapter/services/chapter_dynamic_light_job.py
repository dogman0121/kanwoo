from kanwoo.chapter.entity import ChapterPagesOptimizationStatus
from kanwoo.chapter.models import Chapter, OptimizedPage
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.chapter.services.chapter_dynamic_light import ChapterDynamicLightService
from kanwoo.file_storage import S3Storage
from kanwoo.image import Img
from kanwoo.logs import log_runtime, runtime_logger as logger
from kanwoo.unit_of_work import UnitOfWork
from kanwoo.translation.entities import ReadingModeEnum


class ChapterPagesChangedError(Exception):
    """Страницы главы изменились во время расчёта карт."""


class ChapterDynamicLightJobService:
    def __init__(
        self,
        repository: ChapterRepository,
        storage: S3Storage,
        dynamic_light: ChapterDynamicLightService,
        unit_of_work: UnitOfWork,
    ):
        self.repository = repository
        self.storage = storage
        self.dynamic_light = dynamic_light
        self.unit_of_work = unit_of_work

    @staticmethod
    @log_runtime
    def _get_optimized_pages(chapter: Chapter) -> list[OptimizedPage]:
        return [page for page in chapter.pages if isinstance(page, OptimizedPage)]

    @staticmethod
    def _get_page_keys(pages: list[OptimizedPage]) -> list[tuple[int, str, str, str]]:
        return [(page.chapter_id, page.source_uuid, page.file_uuid, page.path) for page in pages]

    @log_runtime
    def _load_images(self, pages: list[OptimizedPage]) -> list[Img]:
        images = []

        for page in pages:
            file = self.storage.read(page.path)

            # Храним сжатые данные; process декодирует только текущее окно изображений.
            image = Img(
                filename=file.filename,
                content_type=file.content_type,
                bytes=file.bytes,
                width=page.width,
                height=page.height,
            )
            images.append(image)

        return images

    def _get_chapter_for_save(
        self, chapter_id: int, page_keys: list[tuple[int, str, str, str]],
    ) -> Chapter | None:
        chapter = self.repository.get_chapter_by_id(chapter_id, public=False, for_update=True)

        if chapter is None or chapter.optimization_status_id != ChapterPagesOptimizationStatus.COMPLETED.value:
            logger.info(
                "Сохранение карт пропущено: chapter_id=%s reason=%s optimization_status_id=%s",
                chapter_id, "chapter_missing" if chapter is None else "optimization_not_completed",
                None if chapter is None else chapter.optimization_status_id,
            )
            return None

        if self._get_page_keys(self._get_optimized_pages(chapter)) != page_keys:
            logger.warning("Страницы изменились перед сохранением карт: chapter_id=%s", chapter_id)
            raise ChapterPagesChangedError()

        return chapter

    def _save_page_maps(
        self,
        chapter_id: int,
        page_keys: list[tuple[int, str, str, str]],
        maps: dict[tuple[int, str, str, str], Img],
    ) -> Chapter | None:
        with self.unit_of_work:
            chapter = self._get_chapter_for_save(chapter_id, page_keys)
            if chapter is None:
                return None

            for page, key in zip(self._get_optimized_pages(chapter), page_keys, strict=True):
                if page.color_map is None and key in maps:
                    page.color_map = maps[key].bytes

        return chapter

    def _save_background_map(
        self, chapter_id: int, page_keys: list[tuple[int, str, str, str]], background_map: Img,
    ) -> None:
        with self.unit_of_work:
            chapter = self._get_chapter_for_save(chapter_id, page_keys)

            if chapter is not None and chapter.background_color_map is None:
                chapter.background_color_map = background_map.bytes

        logger.info(
            "Сохранение карты фона завершено: chapter_id=%s chapter_available=%s",
            chapter_id, chapter is not None,
        )

    @staticmethod
    def get_reading_mode(chapter: Chapter) -> ReadingModeEnum:
        translation = chapter.translation

        if translation is None or not translation.default_reading_mode_id:
            return ReadingModeEnum.VERTICAL

        return ReadingModeEnum(translation.default_reading_mode_id)

    @staticmethod
    def needs_background(chapter: Chapter, reading_mode: ReadingModeEnum) -> bool:
        return reading_mode != ReadingModeEnum.HORIZONTAL and chapter.background_color_map is None

    @log_runtime
    def compute(self, chapter_id: int) -> None:
        completed = ChapterPagesOptimizationStatus.COMPLETED.value
        chapter = self.repository.get_chapter_by_id(chapter_id, public=False)

        if chapter is None:
            logger.info("Расчёт карт пропущен: chapter_id=%s reason=chapter_missing", chapter_id)
            return

        logger.info(
            "Состояние главы для расчёта карт: chapter_id=%s optimization_status_id=%s",
            chapter_id, chapter.optimization_status_id,
        )

        if chapter.optimization_status_id != completed:
            logger.info("Расчёт карт пропущен: chapter_id=%s reason=optimization_not_completed", chapter_id)
            return

        pages = self._get_optimized_pages(chapter)
        pending_pages = [page for page in pages if page.color_map is None]
        reading_mode = self.get_reading_mode(chapter)
        needs_background = self.needs_background(chapter, reading_mode)

        logger.info(
            "Страницы для расчёта карт: chapter_id=%s source_pages=%s original_pages=%s "
            "completed_original_pages=%s optimized_pages=%s background_missing=%s missing_page_maps=%s",
            chapter_id, len(chapter.chapter_pages),
            sum(page.is_orig for page in chapter.chapter_pages),
            sum(page.is_orig and page.process_status_id == completed for page in chapter.chapter_pages),
            len(pages), needs_background, len(pending_pages),
        )

        if not pages:
            logger.info("Расчёт карт пропущен: chapter_id=%s reason=no_optimized_pages", chapter_id)
            return

        if not needs_background and not pending_pages:
            logger.info("Расчёт карт пропущен: chapter_id=%s reason=maps_complete", chapter_id)
            return

        self._compute_maps(
            chapter, pages, pending_pages,
            reading_mode=reading_mode,
            include_background=needs_background,
        )

    @log_runtime
    def _compute_maps(
        self,
        chapter: Chapter,
        pages: list[OptimizedPage],
        pending_pages: list[OptimizedPage],
        *,
        reading_mode: ReadingModeEnum,
        include_background: bool,
    ) -> None:
        chapter_id = chapter.id

        logger.info(
            "Начат расчёт карт: chapter_id=%s reading_mode=%s include_background=%s",
            chapter_id, reading_mode.name, include_background,
        )

        # Горизонтальные карты страниц не зависят от соседних изображений.
        pages_to_load = pending_pages if reading_mode == ReadingModeEnum.HORIZONTAL else pages

        page_keys = self._get_page_keys(pages)
        pending_indices = {index for index, page in enumerate(pages_to_load) if page.color_map is None}
        pending_page_keys = self._get_page_keys(pending_pages)

        result = self.dynamic_light.process(
            self._load_images(pages_to_load),
            reading_mode,
            page_indices=pending_indices,
            include_background=include_background,
        )

        background_map = None
        if include_background:
            page_maps, background_map = result
        else:
            page_maps = result

        logger.info(
            "Карты рассчитаны: chapter_id=%s page_maps=%s background_generated=%s",
            chapter_id, len(page_maps), background_map is not None,
        )

        if pending_page_keys:
            maps_by_key = dict(zip(pending_page_keys, page_maps, strict=True))
            chapter = self._save_page_maps(chapter_id, page_keys, maps_by_key)

        if background_map is not None and chapter is not None and chapter.background_color_map is None:
            self._save_background_map(chapter_id, page_keys, background_map)
