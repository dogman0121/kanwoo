from kanwoo.database import DBTransaction
from kanwoo.unit_of_work import UnitOfWork

from kanwoo.chapter.dto import CreateChapterDTO
from kanwoo.chapter.exceptions import ChapterNotFoundException, ChapterWithNumberAlreadyExists, ChapterDeleteNotAllowed
from kanwoo.chapter.models import Chapter
from kanwoo.chapter.permissions import ChapterPolicy
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.chapter.services.chapter_page import ChapterPageService
from kanwoo.chapter.services.chapter_pages_optimization import ChapterPagesOptimizationService


class ChapterService:

    def __init__(
            self,
            db_transaction: DBTransaction,
            chapter_page_service: ChapterPageService,
            chapter_repo: ChapterRepository,
            chapter_policy: ChapterPolicy,
            unit_of_work: UnitOfWork,
            pages_optimization_service: "ChapterPagesOptimizationService",
        ):
        self.chapter_repo = chapter_repo
        self.chapter_page_service = chapter_page_service
        self.chapter_policy = chapter_policy
        self.db_transaction = db_transaction
        self.unit_of_work = unit_of_work
        self.pages_optimization_service = pages_optimization_service

    def _delete_chapter(self, chapter: Chapter):
        self.chapter_repo.delete_chapter(chapter)

    def system_get_chapter_by_id(self, chapter_id):
        chapter = self.chapter_repo.get_chapter_by_id(chapter_id)

        if chapter is None:
            raise ChapterNotFoundException()

        return chapter

    def user_get_chapter_by_id(self, profile, chapter_id, by_link=False):
        chapter = self.chapter_repo.get_chapter_by_id_from_user(profile, chapter_id, by_link=by_link)

        if chapter is None:
            raise ChapterNotFoundException()

        return chapter

    def user_create_chapter(self, actor, translation, data: CreateChapterDTO):
        chapter_with_same_number_exists = self.chapter_repo.check_chapter_with_number(translation.id, data.chapter, data.extra_number)
        if chapter_with_same_number_exists:
            raise ChapterWithNumberAlreadyExists()

        with self.unit_of_work:
            chapter = Chapter(
                name=data.name,
                chapter=data.chapter,
                translation_id=translation.id,
                creator_id=actor.id,
                extra_number=data.extra_number,
                privacy_id=data.privacy_id,
            )

            for page_file in data.pages:
                page_filename = page_file.filename

                page_order = data.pages_order.index(page_filename)

                self.chapter_page_service.create_page(chapter, page_file, page_order)

            self.chapter_repo.create_chapter(chapter)

            return chapter

    def system_delete_chapter(self, chapter: Chapter):
        self._delete_chapter(chapter)

    def user_delete_chapter(self, actor, chapter: Chapter):
        if self.chapter_policy.can_delete(actor, chapter):
            self.chapter_repo.delete_chapter(chapter)

        raise ChapterDeleteNotAllowed

    def user_get_last_added_chapters(self, actor, cursor):
        return self.chapter_repo.get_last_added_chapters(actor, cursor)

    def user_get_translation_last_chapter_number(self, actor, translation_id):
        return self.chapter_repo.get_translation_last_chapter_number(translation_id)
