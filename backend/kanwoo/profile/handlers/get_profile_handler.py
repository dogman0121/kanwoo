from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer
from kanwoo.profile.middleware import profile_required
from kanwoo.profile.schemas import GetProfileSchema
from kanwoo.profile.services import ProfilePublicService
from kanwoo.utils import respond


@profile_required()
@inject
def get_profile_handler(
    current_profile,
    profile_slug,
    profile_service: ProfilePublicService = Provide[AppContainer.profile_container.profile_public_service],
):
    profile = profile_service.get_profile_by_slug(profile_slug)
    return respond(data=GetProfileSchema().dump(profile))
