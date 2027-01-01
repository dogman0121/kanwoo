from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer, current_profile
from kanwoo.middleware import load_profile, pagination
from kanwoo.utils import respond
from kanwoo.home.schemas import GetHomeChapterSchema
from kanwoo.chapter.services.chapter_public import ChapterPublicService
from kanwoo.chapter.services.chapter_context import ChapterContextService
from kanwoo.chapter.schemas import GetChapterContextSchema


@load_profile(csrf_protect=False)
@pagination
@inject
def get_last_added_chapters_handler(
    chapter_public_service: ChapterPublicService = Provide[AppContainer.chapter_container.chapter_public_service],
    chapter_context_service: ChapterContextService = Provide[AppContainer.chapter_container.chapter_context_service],
    cursor=None,
):
    chapters, cursor, has_more = chapter_public_service.get_last_added_chapters(cursor)
    chapters_contexts = [
        chapter_context_service.get(current_profile, chapter, include_translation=True, include_manga=True)
        for chapter in chapters
    ]

    return respond(
        data=GetHomeChapterSchema().dump(chapters, many=True),
        context=GetChapterContextSchema().dump(chapters_contexts, many=True),
        cursor=cursor,
        has_more=has_more,
    )
