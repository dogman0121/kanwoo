from kanwoo.logs import log_runtime
from kanwoo.chapter.dto import ChapterContextDTO
from kanwoo.chapter.models import Chapter


class ChapterContextService:

    @log_runtime
    def get(
        self,
        actor,
        chapter: Chapter,
        include_translation = False,
        include_manga = False
    ):
        context = ChapterContextDTO(
            translation=None,
            manga=None
        )

        if include_manga:
            context.manga = chapter.translation.manga
        if include_translation:
            context.translation = chapter.translation

        return context
