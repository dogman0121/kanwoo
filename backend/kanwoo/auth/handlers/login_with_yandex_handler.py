from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.utils import respond
from flask_jwt_extended import set_access_cookies, set_refresh_cookies
from kanwoo.database import DBTransaction
from kanwoo.profile.dto import CreateProfileDTO
from kanwoo.profile.schemas import CurrentProfileSchema
from kanwoo.profile.services import ProfileAuthService
from ..dto import AuthYandexOauthDTO
from ..schemas import AuthYandexOauthSchema
from ..services import AuthService, JWTService, YandexOauthService


@inject
def login_with_yandex_handler(
    auth_service: AuthService = Provide[AppContainer.auth_container.auth_service],
    profile_auth_service: ProfileAuthService = Provide[AppContainer.profile_container.profile_auth_service],
    yandex_oauth_service: YandexOauthService = Provide[AppContainer.auth_container.yandex_oauth_service],
    jwt_service: JWTService = Provide[AppContainer.auth_container.jwt_service],
    db_transaction: DBTransaction = Provide[AppContainer.db_transaction],
):
    data = AuthYandexOauthSchema().load(request.json)
    with db_transaction:
        user, created, oauth_data = auth_service.process_yandex_oauth(AuthYandexOauthDTO(**data))
        if created:
            avatar = None
            if not oauth_data.is_avatar_empty and oauth_data.default_avatar_id:
                avatar = yandex_oauth_service.get_user_avatar(oauth_data.default_avatar_id)
            profile_auth_service.system_create_profile(CreateProfileDTO(
                name=oauth_data.login, slug=oauth_data.login, about=None,
                avatar=avatar, creator_id=user.id, owner_id=user.id,
            ))
            db_transaction.flush()
        profiles = profile_auth_service.user_get_user_profiles(user)
    response = respond(
        data=CurrentProfileSchema().dump(profiles, many=True), metadata={"created": created},
    )
    access_token, refresh_token = jwt_service.create_auth_tokens(user)

    set_access_cookies(response, access_token)
    set_refresh_cookies(response, refresh_token)
    
    return response
