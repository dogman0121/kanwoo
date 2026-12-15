from kanwoo.database import DBTransaction
from kanwoo.unit_of_work import UnitOfWork

from kanwoo.chapter.dto import CreateChapterDTO
from kanwoo.chapter.exceptions import ChapterNotFoundException, ChapterWithNumberAlreadyExists, ChapterDeleteNotAllowed
from kanwoo.chapter.models import Chapter
from kanwoo.chapter.permissions import ChapterPolicy
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.chapter.services.chapter_pages_optimization import ChapterPagesOptimizationService


class ChapterService:

    def __init__(
            self,
            db_transaction: DBTransaction,
            chapter_repo: ChapterRepository,
            chapter_policy: ChapterPolicy,
            unit_of_work: UnitOfWork,
            pages_optimization_service: "ChapterPagesOptimizationService",
        ):
        self.chapter_repo = chapter_repo
        self.chapter_policy = chapter_policy
        self.db_transaction = db_transaction
        self.unit_of_work = unit_of_work
        self.pages_optimization_service = pages_optimization_service

    def _delete_chapter(self, chapter: Chapter):
        with self.db_transaction:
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

    def system_delete_chapter(self, chapter: Chapter):
        self._delete_chapter(chapter)

    def user_delete_chapter(self, actor, chapter: Chapter):
        if not self.chapter_policy.can_delete(actor, chapter):
            raise ChapterDeleteNotAllowed

        self._delete_chapter(chapter)

    def user_get_last_added_chapters(self, actor, cursor):
        return self.chapter_repo.get_last_added_chapters(actor, cursor)

    def user_get_translation_last_chapter_number(self, actor, translation_id):
        return self.chapter_repo.get_translation_last_chapter_number(translation_id)
