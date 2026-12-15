from kanwoo.chapter.entity import ChapterPagesOptimizationStatus
from kanwoo.chapter.models import Chapter, OptimizedPage
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.chapter.services.chapter_dynamic_light import ChapterDynamicLightService
from kanwoo.file_storage import S3Storage
from kanwoo.image import Img
from kanwoo.logs import log_runtime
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
            return None

        if self._get_page_keys(self._get_optimized_pages(chapter)) != page_keys:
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

    @staticmethod
    def _get_reading_mode(chapter: Chapter) -> ReadingModeEnum:
        translation = chapter.translation
        if translation is None or not translation.default_reading_mode_id:
            return ReadingModeEnum.VERTICAL

        return ReadingModeEnum(translation.default_reading_mode_id)

    @log_runtime
    def compute(self, chapter_id: int) -> None:
        completed = ChapterPagesOptimizationStatus.COMPLETED.value
        chapter = self.repository.get_chapter_by_id(chapter_id, public=False)

        if chapter is None or chapter.optimization_status_id != completed:
            return

        pages = self._get_optimized_pages(chapter)
        if not pages:
            return

        if chapter.background_color_map is not None and all(page.color_map is not None for page in pages):
            return

        self._compute_maps(chapter, pages)

    def _compute_maps(self, chapter: Chapter, pages: list[OptimizedPage]) -> None:
        chapter_id = chapter.id
        needs_background = chapter.background_color_map is None
        reading_mode = self._get_reading_mode(chapter)

        pages_to_load = pages
        # Для горизонтального режиме можно не пересчитывать, 
        # так как карта для каждой страницы одна и та же
        if not needs_background and reading_mode == ReadingModeEnum.HORIZONTAL:
            pages_to_load = [page for page in pages if page.color_map is None]

        page_keys = self._get_page_keys(pages)
        pending_indices = {index for index, page in enumerate(pages_to_load) if page.color_map is None}
        pending_pages = [page for index, page in enumerate(pages_to_load) if index in pending_indices]
        pending_page_keys = self._get_page_keys(pending_pages)

        result = self.dynamic_light.process(
            self._load_images(pages_to_load),
            reading_mode,
            page_indices=pending_indices,
            include_background=needs_background,
        )

        background_map = None
        if needs_background:
            page_maps, background_map = result
        else:
            page_maps = result

        if pending_page_keys:
            maps_by_key = dict(zip(pending_page_keys, page_maps, strict=True))
            chapter = self._save_page_maps(chapter_id, page_keys, maps_by_key)

        if background_map is not None and chapter is not None and chapter.background_color_map is None:
            self._save_background_map(chapter_id, page_keys, background_map)
