from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, respond

from kanwoo.profile.middleware import profile_required
from kanwoo.translation.services import TranslationService
from kanwoo.translation.schemas import GetTranslationContextSchema
from kanwoo.studio.schemas import GetStudioTranslationSchema
from kanwoo.studio.services import StudioTranslationService

@profile_required()
@inject
def get_translation_handler(
    current_profile,
    translation_id,
    studio_translation_service: StudioTranslationService = Provide[AppContainer.studio_translation_service],
):
    translation = studio_translation_service.get_translation_by_id(current_profile, translation_id)

    translation_context = studio_translation_service.get_translation_context(current_profile, translation)

    return respond(
        data=GetStudioTranslationSchema().dump(translation),
        context=GetTranslationContextSchema().dump(translation_context)
    )