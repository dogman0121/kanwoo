from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, respond
from kanwoo.profile.middleware import profile_required
from kanwoo.studio.schemas import GetStudioChapterListItemSchema
from kanwoo.studio.services import StudioTranslationService, StudioChapterService

@profile_required()
@inject
def get_translations_chapters_handler(
    current_profile,
    translation_id,
    studio_translation_service: StudioTranslationService = Provide[AppContainer.studio_container.studio_translation_service],
    studio_chapter_service: StudioChapterService = Provide[AppContainer.studio_container.studio_chapter_service]
):
    translation = studio_translation_service.get_translation_by_id(current_profile, translation_id)

    chapters = studio_chapter_service.get_translation_chapters(current_profile, translation)

    return respond(
        data=GetStudioChapterListItemSchema(many=True).dump(chapters)
    )
