from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.utils import respond
from flask_jwt_extended import set_access_cookies, set_refresh_cookies
from kanwoo.database import DBTransaction
from kanwoo.profile.dto import CreateProfileDTO
from kanwoo.profile.schemas import CurrentProfileSchema
from kanwoo.profile.services import ProfileAuthService
from kanwoo.profile.utils import set_auth_profile_cookie
from ..dto import AuthRegisterDTO
from ..schemas import AuthRegisterSchema
from ..services import AuthService, JWTService


@inject
def register_handler(
    auth_service: AuthService = Provide[AppContainer.auth_container.auth_service],
    profile_auth_service: ProfileAuthService = Provide[AppContainer.profile_container.profile_auth_service],
    jwt_service: JWTService = Provide[AppContainer.auth_container.jwt_service],
    db_transaction: DBTransaction = Provide[AppContainer.db_transaction],
):
    data = AuthRegisterSchema().load(request.json)
    with db_transaction:
        user, created = auth_service.register_user(AuthRegisterDTO(
            code=data["code"], email=data["email"], password=data["password"],
        ))
        if created:
            profile = profile_auth_service.system_create_profile(
                CreateProfileDTO(
                    name=data["name"],
                    slug=data["name"],
                    about=None,
                    avatar=None,
                    creator_id=None, 
                    owner_id=user.id,
                )
            )
            db_transaction.flush()

            profile = profile_auth_service.select_profile(user, profile.id)
            result = CurrentProfileSchema().dump([profile], many=True)
        else:
            profiles = profile_auth_service.user_get_user_profiles(user)
            result = CurrentProfileSchema().dump(profiles, many=True)

    response = respond(data=result, metadata={"created": created})
    
    access_token, refresh_token = jwt_service.create_auth_tokens(user)
    set_access_cookies(response, access_token)
    set_refresh_cookies(response, refresh_token)
    
    if created:
        set_auth_profile_cookie(response, profile)

    return response
