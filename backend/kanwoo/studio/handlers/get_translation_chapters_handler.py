from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, respond
from kanwoo.exceptions import ApiForbidden
from kanwoo.profile.middleware import profile_required
from kanwoo.translation.services import TranslationService
from kanwoo.translation.permissions import TranslationPolicy
from kanwoo.chapter.services import ChapterService
from kanwoo.studio.schemas import GetStudioChapterListItemSchema
from kanwoo.studio.services import StudioTranslationService, StudioChapterService

@profile_required()
@inject
def get_translations_chapters_handler(
    current_profile,
    translation_id,
    translation_policy: TranslationPolicy = Provide[AppContainer.translation_container.translation_policy],
    studio_translation_service: StudioTranslationService = Provide[AppContainer.studio_translation_service],
    studio_chapter_service: StudioChapterService = Provide[AppContainer.studio_chapter_service]
):
    translation = studio_translation_service.get_translation_by_id(current_profile, translation_id)

    if not translation_policy.can_view_chapters(current_profile, translation):
        raise ApiForbidden()

    chapters = studio_chapter_service.get_translation_chapters(translation)

    return respond(
        data=GetStudioChapterListItemSchema(many=True).dump(chapters)
    )
