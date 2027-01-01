from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer
from kanwoo.logs import log_runtime
from kanwoo.manga.schemas import GetMangaSchemaMini
from kanwoo.manga.services import MangaPublicService
from kanwoo.profile.middleware import profile_required
from kanwoo.profile.services import ProfilePublicService
from kanwoo.utils import respond


@log_runtime
@profile_required(optional=True)
@inject
def get_profile_manga_handler(
    current_profile,
    profile_slug,
    profile_service: ProfilePublicService = Provide[AppContainer.profile_container.profile_public_service],
    manga_public_service: MangaPublicService = Provide[AppContainer.manga_container.manga_public_service],
):
    profile = profile_service.get_profile_by_slug(profile_slug)
    manga = manga_public_service.get_profile_manga(current_profile, profile)
    return respond(data=GetMangaSchemaMini(many=True).dump(manga))
