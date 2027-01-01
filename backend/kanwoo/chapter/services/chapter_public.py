from kanwoo.logs import log_runtime

from kanwoo.chapter.exceptions import ChapterNotFoundException, ChapterDeleteNotAllowed
from kanwoo.chapter.models import Chapter
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.chapter.permissions import ChapterPolicy
from kanwoo.chapter.services.chapter_crud import ChapterCRUDService


class ChapterPublicService:

    def __init__(
        self,
        chapter_repo: ChapterRepository,
        chapter_crud_service: ChapterCRUDService,
        chapter_policy: ChapterPolicy,
    ):
        self.chapter_repo = chapter_repo
        self.chapter_crud_service = chapter_crud_service
        self.chapter_policy = chapter_policy

    @log_runtime
    def get_chapter_by_id(self, chapter_id) -> Chapter:
        chapter = self.chapter_repo.get_chapter_by_id(
            chapter_id, 
            public=True, 
            include_prev_chapter_id=True,
            include_next_chapter_id=True,
            include_translation=True,
            include_manga=True,
            include_creator=True
        )
        if chapter is None:
            raise ChapterNotFoundException()

        return chapter

    @log_runtime
    def get_translation_chapters(self, translation_id):
        chapters = self.chapter_repo.get_translation_chapters(translation_id, public=True)

        return chapters or []

    @log_runtime
    def get_chapter_by_id_for_actor(self, actor, chapter_id: int, *, by_link=False) -> Chapter:
        chapter = self.chapter_repo.get_chapter_by_id_from_user(actor, chapter_id, by_link=by_link)
        if chapter is None:
            raise ChapterNotFoundException()
        return chapter

    def delete_chapter(self, actor, chapter: Chapter):
        if not self.chapter_policy.can_delete(actor, chapter):
            raise ChapterDeleteNotAllowed()
        self.chapter_crud_service.delete_chapter(chapter)

    @log_runtime
    def get_last_added_chapters(self, cursor=None):
        return self.chapter_repo.get_last_added_chapters(cursor)
