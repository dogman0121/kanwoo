from functools import wraps
from flask import request, g
from dependency_injector.wiring import inject, Provide

from kanwoo.containers import AppContainer
from kanwoo.exceptions import ApiUnauthorized
from kanwoo.auth.middleware import login_required
from kanwoo.profile.permissions import ProfileAuthPolicy
from kanwoo.profile.services import ProfileAuthCachedService
from kanwoo.profile.exceptions import ProfileNotFoundException
from kanwoo.profile.entity import AnonymousProfile, DebugProfile
from kanwoo.user.entity import DebugUser

def profile_required(optional=False, csrf_protect=True):
    def decorator(func):
        @wraps(func)
        @login_required(optional=optional, csrf_protect=csrf_protect)
        @inject
        def wrapper(
            user, 
            *args, 
            profile_auth_cached_service: ProfileAuthCachedService = Provide[AppContainer.profile_container.profile_auth_cached_service],
            profile_auth_policy: ProfileAuthPolicy = Provide[AppContainer.profile_container.profile_auth_policy],
            auth_profile_cookie: str = Provide[AppContainer.config.AUTH_PROFILE_COOKIE_NAME],
            debug: bool = Provide[AppContainer.config.DEBUG],
            **kwargs
        ):
            g.current_profile = AnonymousProfile()

            curr_user = getattr(user, "_get_current_object", lambda: user)()

            if debug and isinstance(curr_user, DebugUser):
                g.current_profile = DebugProfile()
            elif curr_user is None:
                if not optional:
                    raise ApiUnauthorized()
            else:
                profile_id = request.cookies.get(auth_profile_cookie, type=int)

                if profile_id is None:
                    if not optional:
                        raise ApiUnauthorized()
                else:
                    try:
                        profile = profile_auth_cached_service.get(profile_id)

                        if profile_auth_policy.can_use(curr_user, profile):
                            g.current_profile = profile
                        else:
                            if not optional:
                                raise ApiUnauthorized()
        
                    except ProfileNotFoundException:
                        if not optional:
                            raise ApiUnauthorized()
            
            return func(g.current_profile, *args, **kwargs)    
        return wrapper
    return decorator


def _profile_context(optional, csrf_protect):
    def decorator(func):
        @profile_required(optional=optional, csrf_protect=csrf_protect)
        @wraps(func)
        def wrapper(profile, *args, **kwargs):
            return func(*args, **kwargs)

        return wrapper
    return decorator


def require_profile(csrf_protect=True):
    """Require an active profile and expose it through current_profile."""
    return _profile_context(optional=False, csrf_protect=csrf_protect)


def load_profile(csrf_protect=True):
    """Resolve a profile, allowing anonymous requests, without an argument."""
    return _profile_context(optional=True, csrf_protect=csrf_protect)

