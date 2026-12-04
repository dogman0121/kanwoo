from dependency_injector.wiring import inject, Provide
from flask import request

from kanwoo import AppContainer
from kanwoo.exceptions import ApiBadRequest
from kanwoo.utils import respond
from kanwoo.profile.middleware import profile_required
from kanwoo.translation.schemas import GetTranslationContextSchema
from kanwoo.studio.schemas import GetStudioTranslationSchema
from kanwoo.studio.services import StudioProfileService, StudioTranslationService


@profile_required()
@inject
def get_profile_translations_list_handler(
    current_profile,
    profile_slug,
    profile_service: StudioProfileService = Provide[AppContainer.studio_container.studio_profile_service],
    translation_service: StudioTranslationService = Provide[AppContainer.studio_container.studio_translation_service]
):
    profile = profile_service.get_profile_by_slug(current_profile, profile_slug)

    translations_list = translation_service.get_profile_translations(current_profile, profile)

    translations_contexts = [
        translation_service.get_translation_context(current_profile, translation)
        for translation in translations_list
    ]

    return respond(
        data=GetStudioTranslationSchema(many=True).dump(translations_list),
        context=GetTranslationContextSchema(many=True).dump(translations_contexts)
    )