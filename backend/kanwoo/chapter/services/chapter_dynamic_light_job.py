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
        images = list(map(lambda page: Img.from_file(self.storage.read(page.path)), pages_to_load))

        pending_images = [
            image for page, image in zip(pages_to_load, images, strict=True)
            if page.color_map is None
        ]
        page_maps = self.dynamic_light.generate_page_maps(pending_images)
        pending_maps = dict(zip(self._get_page_keys(pending_pages), page_maps, strict=True))

        background_map = self.dynamic_light.generate_background_map(images) if needs_background else None

        with self.unit_of_work:
            chapter = self.repository.get_chapter_by_id(chapter_id, public=False, for_update=True)
            if chapter is None or chapter.optimization_status_id != completed:
                return

            pages = self._get_optimized_pages(chapter)
            if self._get_page_keys(pages) != page_keys:
                raise ChapterPagesChangedError()

            for page, key in zip(pages, page_keys, strict=True):
                if page.color_map is None and key in pending_maps:
                    page.color_map = pending_maps[key].bytes

            if chapter.background_color_map is None and background_map is not None:
                chapter.background_color_map = background_map.bytes
