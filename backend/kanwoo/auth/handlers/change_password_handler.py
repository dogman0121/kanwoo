from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.utils import respond
from kanwoo import current_user
from kanwoo.middleware import require_login
from ..schemas import AuthChangePasswordSchema
from ..services import AuthService


@require_login()
@inject
def change_password_handler(
    auth_service: AuthService = Provide[AppContainer.auth_container.auth_service],
):
    data = AuthChangePasswordSchema().load(request.json)

    auth_service.change_password(current_user, data["old_password"], data["new_password"])
    
    return respond(data={"success": True})
