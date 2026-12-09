from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.utils import respond
from ..schemas import AuthResetPasswordVerifySchema
from ..services import AuthService


@inject
def get_reset_password_token_handler(
    auth_service: AuthService = Provide[AppContainer.auth_container.auth_service],
):
    data = AuthResetPasswordVerifySchema().load(request.json)

    token = auth_service.get_reset_password_token(data["email"], data["code"])
    
    return respond(data={"token": token})
