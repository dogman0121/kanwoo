from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, respond
from kanwoo.profile.middleware import profile_required
from kanwoo.studio.services import StudioMangaService, StudioProfileService, StudioTranslationService
from kanwoo.translation.dto import CreateTranslationDTO
from kanwoo.studio.schemas import CreateStudioProfileTranslationSchema, GetStudioTranslationSchema

@profile_required()
@inject
def create_profile_translation_handler(
    current_profile,
    profile_slug,
    manga_service: StudioMangaService = Provide[AppContainer.studio_container.studio_manga_service],
    translation_service: StudioTranslationService = Provide[AppContainer.studio_container.studio_translation_service],
    profile_service: StudioProfileService = Provide[AppContainer.studio_container.studio_profile_service]
):
    create_schema = CreateStudioProfileTranslationSchema().load(request.json)

    manga = manga_service.get_manga_by_id(current_profile, create_schema["manga_id"])

    create_dto = CreateTranslationDTO(
        name=create_schema["name"],
        privacy_id=create_schema["privacy_id"],
        lang_id=create_schema["lang_id"],
        is_official=False
    )
    
    author = profile_service.get_profile_by_slug(current_profile, profile_slug)

    translation = translation_service.create_manga_translation(current_profile, author, manga, create_dto)

    return respond(data=GetStudioTranslationSchema().dump(translation))