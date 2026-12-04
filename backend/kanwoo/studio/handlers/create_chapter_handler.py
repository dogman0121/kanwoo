from dependency_injector.wiring import Provide, inject
from flask import request

from kanwoo import AppContainer, respond
from kanwoo.idempotency.middleware import idempotent
from kanwoo.profile.middleware import profile_required
from kanwoo.studio.schemas import CreateStudioChapterSchema, GetStudioChapterSchema
from kanwoo.studio.services import StudioChapterService, StudioTranslationService


@profile_required()
@idempotent
@inject
def create_chapter_handler(
    current_profile,
    translation_id,
    translation_service: StudioTranslationService = Provide[AppContainer.studio_container.studio_translation_service],
    chapter_service: StudioChapterService = Provide[AppContainer.studio_container.studio_chapter_service],
):
    data = CreateStudioChapterSchema().load(request.json)

    translation = translation_service.get_translation_by_id(current_profile, translation_id)
    chapter = chapter_service.create_chapter(current_profile, translation, data)

    return respond(data=GetStudioChapterSchema().dump(chapter))
