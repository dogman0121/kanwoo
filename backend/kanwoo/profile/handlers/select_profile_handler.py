from dependency_injector.wiring import Provide, inject
from flask import request

from kanwoo import AppContainer
from kanwoo.auth.middleware import login_required
from kanwoo.profile.schemas import SelectProfileSchema
from kanwoo.profile.services import ProfileAuthService
from kanwoo.profile.utils import set_auth_profile_cookie
from kanwoo.utils import respond


@login_required()
@inject
def select_profile_handler(
    current_user,
    profile_auth_service: ProfileAuthService = Provide[AppContainer.profile_container.profile_auth_service],
):
    data = SelectProfileSchema().load(request.get_json())
    profile = profile_auth_service.select_profile(current_user, data["profile_id"])
    response = respond(data={"success": True})
    set_auth_profile_cookie(response, profile)
    return response
