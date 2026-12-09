from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.utils import respond
from flask_jwt_extended import set_access_cookies, set_refresh_cookies
from kanwoo.profile.schemas import CurrentProfileSchema
from kanwoo.profile.services import ProfileAuthService
from ..dto import AuthLoginDTO
from ..schemas import AuthLoginSchema
from ..services import AuthService, JWTService


@inject
def login_handler(
    auth_service: AuthService = Provide[AppContainer.auth_container.auth_service],
    profile_auth_service: ProfileAuthService = Provide[AppContainer.profile_container.profile_auth_service],
    jwt_service: JWTService = Provide[AppContainer.auth_container.jwt_service],
):
    """Вход по email и паролю.
    ---
    post:
      tags:
        - auth
      summary: Вход по email и паролю
      security: []
      requestBody:
        required: true
        content:
          application/json:
            schema: AuthLoginSchema
      responses:
        "200":
          description: >-
            Список профилей пользователя (может быть пустым). Устанавливаются
            access_token_cookie, refresh_token_cookie, csrf_access_token и
            csrf_refresh_token. Активный профиль не выбирается.
          content:
            application/json:
              schema:
                type: object
                properties:
                  data:
                    type: array
                    items: CurrentProfileSchema
                  context:
                    type: object
                    nullable: true
                  metadata:
                    type: object
                    nullable: true
                  permission:
                    type: object
                    nullable: true
        "400":
          description: >-
            Неверные учётные данные (invalid_credentials), ошибка валидации
            или некорректный JSON (bad_request).
          content: &error_content
            application/json:
              schema:
                type: object
                properties:
                  error: ErrorSchema
        "415":
          description: Ожидается Content-Type application/json (unsupported_media_type).
          content: *error_content
        "429":
          description: Превышен лимит 5 запросов в минуту (too_many_requests).
          content: *error_content
        "500":
          description: Внутренняя ошибка сервера (internal_server_error).
          content: *error_content
    """
    data = AuthLoginSchema().load(request.json)

    user = auth_service.login_user(AuthLoginDTO(**data))

    profiles = profile_auth_service.user_get_user_profiles(user)
    response = respond(data=CurrentProfileSchema().dump(profiles, many=True))
    
    access_token, refresh_token = jwt_service.create_auth_tokens(user)

    set_access_cookies(response, access_token)
    set_refresh_cookies(response, refresh_token)

    return response
