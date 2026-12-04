from dependency_injector.wiring import Provide, inject
from flask import request
from marshmallow import ValidationError

from kanwoo import AppContainer, respond
from kanwoo.exceptions import ApiBadRequest, ApiForbidden
from kanwoo.idempotency.middleware import idempotent
from kanwoo.profile.middleware import profile_required
from kanwoo.translation.permissions import TranslationPolicy
from kanwoo.studio.schemas import CreateStudioChapterSchema, GetStudioChapterSchema
from kanwoo.studio.services import StudioChapterService, StudioTranslationService


@profile_required()
@idempotent
@inject
def create_chapter_handler(
    current_profile,
    translation_id,
    translation_policy: TranslationPolicy = Provide[AppContainer.translation_container.translation_policy],
    translation_service: StudioTranslationService = Provide[AppContainer.studio_translation_service],
    chapter_service: StudioChapterService = Provide[AppContainer.studio_chapter_service],
):
    data = CreateStudioChapterSchema().load(request.json)

    translation = translation_service.get_translation_by_id(current_profile, translation_id)
    if not translation_policy.can_edit(current_profile, translation):
        raise ApiForbidden()
    
    chapter = chapter_service.create_chapter(current_profile, translation, data)

    return respond(data=GetStudioChapterSchema().dump(chapter))
