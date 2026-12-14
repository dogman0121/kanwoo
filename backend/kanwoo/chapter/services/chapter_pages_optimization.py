from typing import Iterator

from flask import current_app
from kombu.exceptions import OperationalError

from kanwoo.entities import File
from kanwoo.file_storage import CHAPTER_OBJECT_PREFIX, S3Storage
from kanwoo.image import ImageServiceFactory, Img
from kanwoo.models import FileModel
from kanwoo.uuid import UUIDGenerator

from kanwoo.chapter.models import ChapterPage, OptimizedPage
from kanwoo.chapter.repositories import ChapterRepository


class ChapterPagesOptimizationService:
    def __init__(
        self,
        file_storage: S3Storage | None,
        image_service_factory: ImageServiceFactory,
        chapter_repo: ChapterRepository,
    ):
        self.storage = file_storage
        self.image_service_factory = image_service_factory
        self.chapter_repo = chapter_repo

    def get_waiting_chapter_ids(self) -> list[int]:
        ### Получаетс список id всех глав, которые ожидают оптимизации ###
        if self.storage is None:
            return []
        return self.chapter_repo.get_waiting_optimization_ids()

    def enqueue_chapter(self, chapter_id: int) -> None:
        from kanwoo.chapter.tasks import optimize_chapter_pages

        try:
            optimize_chapter_pages.delay(chapter_id)
        except OperationalError:
            current_app.logger.exception("Could not enqueue optimization for chapter %s", chapter_id)

    def optimize_page(self, page: ChapterPage) -> list[OptimizedPage]:
        return self.optimize_page_source(page.path)

    def optimize_page_source(self, path: str) -> list[OptimizedPage]:
        source = self.storage.read(path)

        return self.optimize_file(source)

    def optimize_file(
        self, source: File
    ) -> list[OptimizedPage]:
        image = self.image_service_factory.create(source, output_format="WEBP")

        size, boxes = self._get_part_regions(image.size)
        parts = image.encode_regions(size, boxes, "page.webp", "image/webp")

        return [
            self._save_part(part, index)
            for index, part in enumerate(parts)
        ]

    @staticmethod
    def _get_part_regions(
        original_size: tuple[int, int],
    ) -> tuple[tuple[int, int], Iterator[tuple[int, int, int, int]]]:
        original_width, original_height = original_size

        output_width = 1000
        output_height = max(
            1,
            (original_height * output_width + original_width // 2) // original_width
        )

        part_count = (output_height + 1499) // 1500

        boxes = (
            (0, output_height * index // part_count, output_width, output_height * (index + 1) // part_count)
            for index in range(part_count)
        )

        return (output_width, output_height), boxes

    def _save_part(self, part: Img, order: int) -> OptimizedPage:
        """ Сохраняет изображение в хранилище файлов """

        page_uuid = UUIDGenerator.generate_uuid_v4()
        path = f"{CHAPTER_OBJECT_PREFIX}{page_uuid}"

        self.storage.save(part.file, path)

        return OptimizedPage(
            file=FileModel(
                uuid=page_uuid,
                path=path,
                filename=None,
                mimetype=part.content_type,
                file_size=len(part.bytes),
            ),
            width=part.width,
            height=part.height,
            order=order,
        )
