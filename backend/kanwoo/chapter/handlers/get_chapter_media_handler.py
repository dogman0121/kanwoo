from dependency_injector.wiring import Provide, inject

from kanwoo.logs import log_runtime
from kanwoo import AppContainer
from kanwoo.middleware import load_profile
from kanwoo.utils import respond
from kanwoo.chapter.schemas import GetChapterMediaSchema
from kanwoo.chapter.services.chapter_public import ChapterPublicService


@log_runtime
@load_profile()
@inject
def get_chapter_media_handler(
    chapter_id,
    chapter_public_service: ChapterPublicService = Provide[AppContainer.chapter_container.chapter_public_service],
):
    chapter = chapter_public_service.get_chapter_by_id(chapter_id)
    
    return respond(data=GetChapterMediaSchema().dump(chapter))
