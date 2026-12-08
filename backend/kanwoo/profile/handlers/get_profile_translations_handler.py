from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer
from kanwoo.profile.middleware import profile_required
from kanwoo.profile.services import ProfilePublicService
from kanwoo.translation.schemas import GetTranslationSchemaFull
from kanwoo.translation.services import TranslationService
from kanwoo.utils import respond


@profile_required(optional=True)
@inject
def get_profile_translations_handler(
    current_profile,
    profile_slug,
    translation_service: TranslationService = Provide[AppContainer.translation_container.translation_service],
    profile_service: ProfilePublicService = Provide[AppContainer.profile_container.profile_public_service],
):
    profile = profile_service.get_profile_by_slug(profile_slug)
    translations = translation_service.user_get_profile_translations(current_profile, profile)
    return respond(data=GetTranslationSchemaFull(many=True).dump(translations))
