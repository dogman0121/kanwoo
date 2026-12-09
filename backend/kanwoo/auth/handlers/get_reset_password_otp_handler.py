from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.utils import respond
from ..schemas import AuthForgotSchema
from ..services import AuthService


@inject
def get_reset_password_otp_handler(
    auth_service: AuthService = Provide[AppContainer.auth_container.auth_service],
):
    data = AuthForgotSchema().load(request.json)

    auth_service.get_recovery_message(data["email"])

    return respond(data={"success": True}), 201
