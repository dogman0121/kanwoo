from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, respond
from kanwoo.profile.middleware import profile_required
from kanwoo.translation.dto import UpdateTranslationDTO
from kanwoo.studio.schemas import UpdateStudioTranslationSchema, GetStudioTranslationSchema
from kanwoo.studio.services import StudioTranslationService

@profile_required()
@inject
def update_translation_handler(
    current_profile, 
    translation_id,
    translation_service: StudioTranslationService = Provide[AppContainer.studio_container.studio_translation_service]
):
    translation = translation_service.get_translation_by_id(current_profile, translation_id)

    update_data = UpdateStudioTranslationSchema().load(request.json)

    update_dto = UpdateTranslationDTO(
        name=update_data.get("name"),
        privacy_id=update_data.get("privacy_id"),
        default_reading_mode_id=update_data.get("default_reading_mode_id"),
        main_color=update_data.get("main_color"),
        main_color_supplied="main_color" in update_data,
    )

    updated_translation = translation_service.update_translation(current_profile, translation, update_dto)

    return respond(data=GetStudioTranslationSchema().dump(updated_translation))
