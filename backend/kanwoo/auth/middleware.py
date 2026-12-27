from functools import wraps
from flask import request, g
from flask_jwt_extended import (
    verify_jwt_in_request, 
    current_user
)
from jwt.exceptions import ExpiredSignatureError
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, jwt_manager 
from kanwoo.exceptions import ApiUnauthorized
from kanwoo.user.services import UserCachedService
from kanwoo.user.exceptions import UserNotFoundException
from kanwoo.user.entity import DebugUser


@jwt_manager.user_identity_loader
def user_identity_lookup(user):
    if isinstance(user, int):
        return str(user)
    return str(user.id)


@jwt_manager.user_lookup_loader
@inject
def user_lookup_callback(
    _jwt_header, 
    jwt_data,
    user_cached_service: UserCachedService = Provide[AppContainer.user_container.user_cached_service]
):
    identity = jwt_data["sub"]
    if identity is None:
        return None

    try:
        return user_cached_service.get(identity)
    except UserNotFoundException:
        return None 


def login_required(optional=False, refresh=False, csrf_protect=True):
    def decorator(func):
        @wraps(func)
        @inject
        def wrapper(
            *args, 
            debug: bool = Provide[AppContainer.config.DEBUG],
            **kwargs
        ):
            g.current_user = None

            if debug and request.cookies.get("debug_user_cookie", type=bool):
                g.current_user = DebugUser()
                return func(g.current_user, *args, **kwargs)

            original_method = request.method
            if not csrf_protect:
                request.method = "GET"

            try:
                verify_jwt_in_request(optional=optional, refresh=refresh)
                
                g.current_user = current_user._get_current_object()
            except ExpiredSignatureError as e:
                if optional:
                    g.current_user = None
                else:
                    raise e
            finally:
                if not csrf_protect:
                    request.method = original_method  # Возвращаем метод обратно

            return func(g.current_user, *args, **kwargs)
        
        return wrapper
    return decorator


def require_login(refresh=False, csrf_protect=True):
    """Require a user and expose it through context instead of an argument."""
    def decorator(func):
        @login_required(refresh=refresh, csrf_protect=csrf_protect)
        @wraps(func)
        def wrapper(user, *args, **kwargs):
            return func(*args, **kwargs)

        return wrapper
    return decorator
