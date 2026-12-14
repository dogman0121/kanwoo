from kanwoo.file_storage import FileStorageMixin
from kanwoo.image import ImageServiceFactory
from kanwoo.uuid import UUIDGenerator

from kanwoo.chapter.models import Page
from kanwoo.chapter.repositories import ChapterRepository


class ChapterPageService:

    def __init__(
            self,
            file_storage: FileStorageMixin,
            image_service_factory: ImageServiceFactory,
            chapter_repo: ChapterRepository
        ):
        self.file_storage = file_storage
        self.image_service_factory = image_service_factory
        self.chapter_repo = chapter_repo

    def __get_page_path(self, uuid, ext):
        return f"pages/{uuid}{ext}"

    def create_page(self, chapter, page_file, order):
        page_filename, _ = page_file.filename.rsplit(".", 1)
        page_uuid = UUIDGenerator.generate_uuid_v4()

        image_service = self.image_service_factory.create(page_file, output_format="WEBP")

        page_resized_file = image_service.resize((1280, 1000000))

        self.file_storage.save(page_resized_file, self.__get_page_path(page_uuid, ".webp"))

        page = Page(
            uuid=page_uuid,
            order = order,
            orig_filename = page_filename,
            width=page_resized_file.width,
            height=page_resized_file.height,
            path=self.__get_page_path(page_uuid, ".webp")
        )

        chapter.legacy_pages.append(page)

    def delete_page(self, page):
        self.chapter_repo.delete_page(page)
