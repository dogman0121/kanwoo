from kanwoo.logs import log_runtime

from kanwoo.chapter.exceptions import ChapterNotFoundException
from kanwoo.chapter.models import Chapter
from kanwoo.chapter.repositories import ChapterRepository


class ChapterPublicService:

    def __init__(
        self,
        chapter_repo: ChapterRepository
    ):
        self.chapter_repo = chapter_repo

    @log_runtime
    def get_chapter_by_id(self, chapter_id) -> Chapter:
        chapter = self.chapter_repo.get_chapter_by_id(chapter_id, public=True)
        if chapter is None:
            raise ChapterNotFoundException()

        return chapter

    @log_runtime
    def get_translation_chapters(self, translation_id):
        chapters = self.chapter_repo.get_translation_chapters(translation_id, public=True)

        return chapters or []
