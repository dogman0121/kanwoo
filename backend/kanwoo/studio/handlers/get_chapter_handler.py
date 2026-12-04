from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, respond
from kanwoo.profile.middleware import profile_required
from kanwoo.studio.services import StudioChapterService
from kanwoo.studio.schemas import GetStudioChapterSchema

@profile_required()
@inject
def get_chapter_handler(
    current_profile,
    chapter_id,
    chapter_service: StudioChapterService = Provide[AppContainer.studio_container.studio_chapter_service]
):
    chapter = chapter_service.get_chapter_by_id(current_profile, chapter_id)

    return respond(
        data=GetStudioChapterSchema().dump(chapter)
    )