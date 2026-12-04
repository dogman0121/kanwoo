from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, respond

from kanwoo.profile.middleware import profile_required
from kanwoo.studio.services import StudioMangaService, StudioTranslationService
from kanwoo.studio.schemas import GetStudioTranslationSchema

@profile_required()
@inject
def get_manga_translations_handler(
    current_profile,
    manga_slug,
    translation_service: StudioTranslationService = Provide[AppContainer.studio_container.studio_translation_service],
    manga_service: StudioMangaService = Provide[AppContainer.studio_container.studio_manga_service],
):
    manga = manga_service.get_manga_by_slug(current_profile, manga_slug)

    translations = translation_service.get_official_manga_translations(manga)

    return respond(
        data=GetStudioTranslationSchema(many=True).dump(translations)
    )