from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer
from kanwoo.profile.middleware import profile_required
from kanwoo.profile.permissions import ProfilePolicy
from kanwoo.profile.schemas import GetProfilePermissionsSchema
from kanwoo.profile.services import ProfilePublicService
from kanwoo.utils import respond


@profile_required(optional=True)
@inject
def get_profile_permissions_handler(
    current_profile,
    profile_slug,
    profile_service: ProfilePublicService = Provide[AppContainer.profile_container.profile_public_service],
    profile_policy: ProfilePolicy = Provide[AppContainer.profile_container.profile_policy],
):
    profile = profile_service.get_profile_by_slug(profile_slug)
    return respond(data=GetProfilePermissionsSchema().dump({
        "edit": profile_policy.can_edit(current_profile, profile),
    }))
