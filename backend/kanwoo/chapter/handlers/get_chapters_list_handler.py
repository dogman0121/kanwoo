from flask import request, Blueprint
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.logs import log_runtime
from kanwoo.utils import respond
from kanwoo.exceptions import ApiBadRequest
from kanwoo.profile.middleware import profile_required
from kanwoo.translation.services import TranslationPublicService

from kanwoo.chapter.services import ChapterPublicService
from kanwoo.chapter.schemas import (
    GetChapterSchemaMini, 
)

@log_runtime
@profile_required(optional=True)
@inject
def get_chapters_list_handler(
    current_profile,
    translation_public_service: TranslationPublicService = Provide[AppContainer.translation_container.translation_public_service],
    chapter_public_service: ChapterPublicService = Provide[AppContainer.chapter_container.chapter_public_service]
):
    if "translation_id" in request.args:
        translation_id = request.args.get("translation_id", type=int)
        if translation_id is None:
            raise ApiBadRequest(
                error="invalid_translation", 
                detail={"translation_id": ["Field translation_id must be valid integer."]}
            )

        chapters = chapter_public_service.get_translation_chapters(translation_id)
    else:
        raise NotImplementedError()

    return respond(
        data=log_runtime(GetChapterSchemaMini().dump)(chapters, many=True), 
    )