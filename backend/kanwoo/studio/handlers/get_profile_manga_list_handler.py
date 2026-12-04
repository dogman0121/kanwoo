from dependency_injector.wiring import inject, Provide
from flask import request

from kanwoo import AppContainer
from kanwoo.exceptions import ApiBadRequest
from kanwoo.utils import respond
from kanwoo.profile.middleware import profile_required
from kanwoo.studio.schemas import GetStudioMangaSchema
from kanwoo.studio.services import StudioMangaService, StudioProfileService


@profile_required()
@inject
def get_profile_manga_list_handler(
    current_profile,
    profile_slug,
    profile_service: StudioProfileService = Provide[AppContainer.studio_container.studio_profile_service],
    manga_service: StudioMangaService = Provide[AppContainer.studio_container.studio_manga_service]
):
    profile = profile_service.get_profile_by_slug(current_profile, profile_slug)

    manga_list = manga_service.get_profile_manga(current_profile, profile)

    return respond(
        data=GetStudioMangaSchema(many=True).dump(manga_list)
    )