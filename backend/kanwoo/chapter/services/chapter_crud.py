from kanwoo.chapter.dto import (
    CreateChapterDTO, CreateChapterPageDTO, ExistingChapterPageDTO, UpdateChapterDTO,
)
from kanwoo.chapter.exceptions import ChapterNotFoundException, ChapterWithNumberAlreadyExists
from kanwoo.chapter.models import Chapter, ChapterPage
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.exceptions import ApiBadRequest
from kanwoo.unit_of_work import UnitOfWork


class ChapterCRUDService:
    def __init__(
        self,
        chapter_repo: ChapterRepository,
        unit_of_work: UnitOfWork,
    ):
        self.chapter_repo = chapter_repo
        self.unit_of_work = unit_of_work

    def get_chapter_by_id(self, chapter_id: int, *, for_update=False) -> Chapter:
        chapter = self.chapter_repo.get_chapter_by_id(chapter_id, public=False, for_update=for_update)
        if chapter is None:
            raise ChapterNotFoundException()
        return chapter

    def create_chapter(self, data: CreateChapterDTO) -> Chapter:
        with self.unit_of_work:
            if self.chapter_repo.check_chapter_with_number(data.translation_id, data.chapter, data.extra_number):
                raise ChapterWithNumberAlreadyExists()
            self._validate_page_uuids(data.pages)
            chapter = Chapter(
                translation_id=data.translation_id,
                creator_id=data.creator_id,
                chapter=data.chapter,
                privacy_id=data.privacy_id,
                name=data.name,
                extra_number=data.extra_number,
                main_color=data.main_color,
                optimization_status_id=data.optimization_status_id,
                chapter_pages=[self._create_page(page, order) for order, page in enumerate(data.pages)],
            )
            self.chapter_repo.create_chapter(chapter)
        return chapter

    def update_chapter(self, chapter: Chapter, data: UpdateChapterDTO) -> Chapter:
        with self.unit_of_work:
            number = data.chapter, data.extra_number
            if number != (chapter.chapter, chapter.extra_number) and self.chapter_repo.check_chapter_with_number(
                chapter.translation_id, *number
            ):
                raise ChapterWithNumberAlreadyExists()
            chapter.chapter_pages = self._prepare_pages(chapter, data.pages)
            chapter.update({
                "name": data.name,
                "chapter": data.chapter,
                "extra_number": data.extra_number,
                "privacy_id": data.privacy_id,
            })
            if data.main_color_supplied:
                chapter.main_color = data.main_color
            if data.optimization_status_id is not None:
                chapter.optimization_status_id = data.optimization_status_id
            if data.reset_background_color_map:
                chapter.background_color_map = None
            self.chapter_repo.flush_chapter()
        return chapter

    def delete_chapter(self, chapter: Chapter):
        with self.unit_of_work:
            self.chapter_repo.delete_chapter(chapter)

    def get_translation_last_chapter_number(self, translation_id: int):
        return self.chapter_repo.get_translation_last_chapter_number(translation_id)

    @staticmethod
    def _create_page(data: CreateChapterPageDTO, order: int) -> ChapterPage:
        return ChapterPage(
            file_uuid=data.file_uuid,
            width=data.width,
            height=data.height,
            order=order,
            is_orig=data.is_orig,
            process_status_id=data.process_status_id,
        )

    @staticmethod
    def _validate_page_uuids(pages: list[CreateChapterPageDTO | ExistingChapterPageDTO]):
        seen = set()
        for page in pages:
            if page.file_uuid in seen:
                raise ApiBadRequest(error="invalid_chapter_page", detail={"uuid": page.file_uuid})
            seen.add(page.file_uuid)

    def _prepare_pages(
        self,
        chapter: Chapter,
        pages: list[CreateChapterPageDTO | ExistingChapterPageDTO],
    ) -> list[ChapterPage]:
        self._validate_page_uuids(pages)
        existing_pages = {page.file_uuid: page for page in chapter.chapter_pages}
        for page in pages:
            is_new = isinstance(page, CreateChapterPageDTO)
            if is_new == (page.file_uuid in existing_pages):
                raise ApiBadRequest(error="invalid_chapter_page", detail={"uuid": page.file_uuid})

        updated_pages = []
        for order, page in enumerate(pages):
            item = self._create_page(page, order) if isinstance(page, CreateChapterPageDTO) else existing_pages[page.file_uuid]
            item.order = order
            updated_pages.append(item)
        return updated_pages
