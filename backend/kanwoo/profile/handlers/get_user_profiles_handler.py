from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer
from kanwoo.auth.middleware import login_required
from kanwoo.profile.schemas import GetProfileSchema
from kanwoo.profile.services import ProfileAuthService
from kanwoo.utils import respond


@login_required()
@inject
def get_user_profiles_handler(
    current_user,
    profile_auth_service: ProfileAuthService = Provide[AppContainer.profile_container.profile_auth_service],
):
    profiles = profile_auth_service.user_get_user_profiles(current_user)
    return respond(data=GetProfileSchema(many=True).dump(profiles))
