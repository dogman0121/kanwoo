from kanwoo.chapter.entity import ChapterPagesOptimizationStatus
from kanwoo.chapter.models import Chapter, OptimizedPage
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.chapter.services.chapter_dynamic_light import ChapterDynamicLightService
from kanwoo.file_storage import S3Storage
from kanwoo.image import Img
from kanwoo.logs import log_runtime
from kanwoo.unit_of_work import UnitOfWork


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

    def _load_images(self, pages: list[OptimizedPage]) -> list[Img]:
        return [Img.from_file(self.storage.read(page.path)) for page in pages]

    def _compute_page_maps(
        self, pages: list[OptimizedPage], images: list[Img],
    ) -> dict[tuple[int, str, str, str], Img]:
        pending = [
            (page, image) for page, image in zip(pages, images, strict=True)
            if page.color_map is None
        ]
        maps = self.dynamic_light.generate_page_maps([image for _, image in pending])
        keys = self._get_page_keys([page for page, _ in pending])
        return dict(zip(keys, maps, strict=True))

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

    @log_runtime
    def compute(self, chapter_id: int) -> None:
        completed = ChapterPagesOptimizationStatus.COMPLETED.value
        chapter = self.repository.get_chapter_by_id(chapter_id, public=False)
        if chapter is None or chapter.optimization_status_id != completed:
            return

        pages = self._get_optimized_pages(chapter)
        if not pages:
            return

        pending_pages = [page for page in pages if page.color_map is None]
        needs_background = chapter.background_color_map is None
        if not pending_pages and not needs_background:
            return

        page_keys = self._get_page_keys(pages)
        pages_to_load = pages if needs_background else pending_pages
        images = self._load_images(pages_to_load)

        if pending_pages:
            pending_maps = self._compute_page_maps(pages_to_load, images)
            chapter = self._save_page_maps(chapter_id, page_keys, pending_maps)
            if chapter is None:
                return

        if needs_background and chapter.background_color_map is None:
            background_map = self.dynamic_light.generate_background_map(images)
            self._save_background_map(chapter_id, page_keys, background_map)
