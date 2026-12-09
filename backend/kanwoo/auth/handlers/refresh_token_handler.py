from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.utils import respond
from flask_jwt_extended import set_access_cookies, set_refresh_cookies
from kanwoo import current_user
from kanwoo.middleware import require_login
from ..services import JWTService


@require_login(refresh=True)
@inject
def refresh_token_handler(
    jwt_service: JWTService = Provide[AppContainer.auth_container.jwt_service],
):
    access_token, refresh_token = jwt_service.create_auth_tokens(current_user)

    response = respond(data={"access_token": access_token, "refresh_token": refresh_token})
    
    set_access_cookies(response, access_token)
    set_refresh_cookies(response, refresh_token)
    
    return response
