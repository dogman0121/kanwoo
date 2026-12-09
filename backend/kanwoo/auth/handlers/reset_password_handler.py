from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.utils import respond
from ..dto import AuthRecoveryDTO
from ..schemas import AuthRecoverySchema
from ..services import AuthService


@inject
def reset_password_handler(
    auth_service: AuthService = Provide[AppContainer.auth_container.auth_service],
):
    data = AuthRecoverySchema().load(request.json)

    auth_service.system_recovery_password(AuthRecoveryDTO(
        token=data["token"], new_password=data["password"],
    ))
    
    return respond(data={"success": True})
