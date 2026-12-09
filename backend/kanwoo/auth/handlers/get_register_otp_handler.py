from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.utils import respond
from ..schemas import AuthEmailVerificationCodeSchema
from ..services import AuthService


@inject
def get_register_otp_handler(
    auth_service: AuthService = Provide[AppContainer.auth_container.auth_service],
):
    data = AuthEmailVerificationCodeSchema().load(request.args)

    auth_service.get_email_verification_message(data["email"])
    
    return respond(data={"success": True})
