from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, respond

from kanwoo.profile.middleware import profile_required
from kanwoo.studio.services import StudioMangaService
from kanwoo.studio.schemas import GetStudioMangaSchema

@profile_required()
@inject
def get_manga_handler(
    current_profile,
    manga_slug,
    manga_service: StudioMangaService = Provide[AppContainer.studio_container.studio_manga_service],
):
    manga = manga_service.get_manga_by_slug(current_profile, manga_slug)

    return respond(data=GetStudioMangaSchema().dump(manga))