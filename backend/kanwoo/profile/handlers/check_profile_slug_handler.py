from dependency_injector.wiring import Provide, inject
from flask import request

from kanwoo import AppContainer
from kanwoo.profile.services import ProfileAuthService
from kanwoo.utils import respond


@inject
def check_profile_slug_handler(
    profile_auth_service: ProfileAuthService = Provide[AppContainer.profile_container.profile_auth_service],
):
    return respond(data={
        "available": profile_auth_service.is_slug_available(request.args.get("slug")),
    })
