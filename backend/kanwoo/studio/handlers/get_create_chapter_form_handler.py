from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer, respond
from kanwoo.entities import Privacy
from kanwoo.profile.middleware import profile_required
from kanwoo.studio.schemas import GetStudioCreateChapterFormSchema
from kanwoo.studio.services import StudioChapterService, StudioTranslationService


@profile_required()
@inject
def get_create_chapter_form_handler(
    current_profile,
    translation_id,
    translation_service: StudioTranslationService = Provide[AppContainer.studio_container.studio_translation_service],
    chapter_service: StudioChapterService = Provide[AppContainer.studio_container.studio_chapter_service],
):
    translation = translation_service.get_translation_by_id(current_profile, translation_id)

    last_chapter_number = chapter_service.get_translation_last_chapter_number_for_create_form(current_profile, translation)

    return respond(
        GetStudioCreateChapterFormSchema().dump({
            "name": "",
            "main_color": None,
            "chapter": last_chapter_number + 1,
            "extra_number": None,
            "privacy_id": Privacy.PRIVATE.value,
            "pages": [],
            "blocked_fields": []
        })
    )
