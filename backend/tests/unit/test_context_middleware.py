from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from flask import Flask, g
from flask_jwt_extended import create_access_token, create_refresh_token
from flask_jwt_extended.exceptions import CSRFError, NoAuthorizationError
from jwt.exceptions import DecodeError

from kanwoo import AppContainer, current_profile, current_user, jwt_manager
from kanwoo.auth.middleware import login_required
from kanwoo.collection.routes import bp as collection_blueprint
from kanwoo.exceptions import ApiUnauthorized
from kanwoo.middleware import load_profile, require_login, require_profile
from kanwoo.profile.entity import AnonymousProfile, DebugProfile
from kanwoo.profile.exceptions import ProfileNotFoundException
from kanwoo.profile.middleware import profile_required
from kanwoo.user.entity import DebugUser


def bound(env, decorator, **options):
    def decorate(handler):
        wrapped = decorator(**options)(handler)
        # Local test handlers are created after the fixture's initial wiring.
        env.container.wire(modules=[
            __name__, "kanwoo.auth.middleware", "kanwoo.profile.middleware",
        ])
        return wrapped
    return decorate


@pytest.fixture
def context_env(monkeypatch):
    app = Flask(__name__)
    app.config.update(
        TESTING=True,
        DEBUG=False,
        JWT_SECRET_KEY="context-middleware-test-secret-key-32-bytes",
        JWT_TOKEN_LOCATION=["headers", "cookies"],
        AUTH_PROFILE_COOKIE_NAME="auth_profile",
    )
    jwt_manager.init_app(app)
    user = SimpleNamespace(id=1)
    profile = SimpleNamespace(id=10, owner_id=1)
    monkeypatch.setattr(jwt_manager, "_user_lookup_callback", lambda header, data: user)
    service = Mock()
    service.system_get_profile_by_id.return_value = profile
    policy = Mock()
    policy.can_use.return_value = True
    container = AppContainer()
    container.config.from_dict(app.config)
    container.profile_container.profile_auth_service.override(service)
    container.profile_container.profile_auth_policy.override(policy)
    container.wire(packages=["kanwoo.collection.handlers"], modules=["kanwoo.auth.middleware", "kanwoo.profile.middleware"])
    with app.app_context():
        access = create_access_token(identity=1)
        refresh = create_refresh_token(identity=1)
    yield SimpleNamespace(
        app=app, container=container, user=user, profile=profile,
        service=service, policy=policy, access=access, refresh=refresh,
    )
    container.unwire()


@pytest.mark.parametrize("decorator", [require_login, require_profile, load_profile])
def test_context_decorators_preserve_route_arguments(context_env, decorator):
    env = context_env

    @bound(env, decorator)
    def handler(resource_id, *, value):
        """Handler metadata survives the adapter."""
        assert current_user._get_current_object() is env.user
        if decorator is not require_login:
            assert current_profile._get_current_object() is env.profile
        return resource_id, value

    with env.app.test_request_context(
        headers={"Authorization": f"Bearer {env.access}", "Cookie": "auth_profile=10"},
    ):
        assert handler(7, value=9) == (7, 9)
    assert handler.__name__ == "handler"
    assert handler.__doc__ == "Handler metadata survives the adapter."


@pytest.mark.parametrize("authenticated", [False, True])
def test_load_profile_allows_missing_profile(context_env, authenticated):
    env = context_env

    @bound(env, load_profile)
    def handler():
        assert isinstance(current_profile._get_current_object(), AnonymousProfile)
        assert current_user._get_current_object() is (env.user if authenticated else None)

    headers = {"Authorization": f"Bearer {env.access}"} if authenticated else {}
    with env.app.test_request_context(headers=headers):
        handler()


@pytest.mark.parametrize("decorator", [require_login, require_profile])
def test_required_context_rejects_anonymous_requests(context_env, decorator):
    env = context_env
    handler = Mock()
    with env.app.test_request_context():
        with pytest.raises(NoAuthorizationError):
            bound(env, decorator)(handler)()
    handler.assert_not_called()


def test_load_profile_rejects_invalid_token(context_env):
    env = context_env
    handler = Mock()
    wrapped = bound(env, load_profile)(handler)
    with env.app.test_request_context(headers={"Authorization": "Bearer invalid"}):
        with pytest.raises(DecodeError):
            wrapped()
    handler.assert_not_called()


@pytest.mark.parametrize("failure", ["missing_cookie", "missing_profile", "forbidden"])
@pytest.mark.parametrize("decorator", [require_profile, load_profile])
def test_profile_authorization(context_env, failure, decorator):
    env = context_env
    if failure == "missing_profile":
        env.service.system_get_profile_by_id.side_effect = ProfileNotFoundException()
    elif failure == "forbidden":
        env.policy.can_use.return_value = False
    headers = {"Authorization": f"Bearer {env.access}"}
    if failure != "missing_cookie":
        headers["Cookie"] = "auth_profile=10"

    @bound(env, decorator)
    def handler():
        assert isinstance(current_profile._get_current_object(), AnonymousProfile)

    with env.app.test_request_context(headers=headers):
        if decorator is require_profile:
            with pytest.raises(ApiUnauthorized):
                handler()
        else:
            handler()


@pytest.mark.parametrize("decorator", [require_login, require_profile, load_profile])
def test_debug_context(context_env, decorator):
    env = context_env
    env.container.config.DEBUG.override(True)

    @bound(env, decorator)
    def handler():
        assert isinstance(current_user._get_current_object(), DebugUser)
        if decorator is not require_login:
            assert isinstance(current_profile._get_current_object(), DebugProfile)

    with env.app.test_request_context(headers={"Cookie": "debug_user_cookie=1"}):
        handler()


def test_context_does_not_leak_between_requests(context_env):
    env = context_env

    @bound(env, require_profile)
    def authenticated():
        assert current_user._get_current_object() is env.user
        assert current_profile._get_current_object() is env.profile

    with env.app.test_request_context(headers={
        "Authorization": f"Bearer {env.access}", "Cookie": "auth_profile=10",
    }):
        authenticated()

    @bound(env, load_profile)
    def anonymous():
        assert current_user._get_current_object() is None
        assert isinstance(current_profile._get_current_object(), AnonymousProfile)

    with env.app.test_request_context():
        anonymous()
    with pytest.raises(RuntimeError):
        current_user._get_current_object()
    with pytest.raises(RuntimeError):
        current_profile._get_current_object()


@pytest.mark.parametrize("decorator", [login_required, profile_required])
def test_legacy_decorators_still_pass_identity(context_env, decorator):
    env = context_env

    @bound(env, decorator)
    def handler(identity, resource_id):
        obj = getattr(identity, "_get_current_object", lambda: identity)()
        assert obj is (env.user if decorator is login_required else env.profile)
        assert g.current_user is env.user
        assert current_user._get_current_object() is env.user
        return resource_id

    with env.app.test_request_context(headers={
        "Authorization": f"Bearer {env.access}", "Cookie": "auth_profile=10",
    }):
        assert handler(7) == 7


def test_login_required_sets_anonymous_user_in_context(context_env):
    env = context_env

    @bound(env, login_required, optional=True)
    def handler(user):
        assert user._get_current_object() is None
        assert g.current_user is None
        assert current_user._get_current_object() is None

    with env.app.test_request_context():
        handler()


def test_login_required_sets_same_debug_user_in_context(context_env):
    env = context_env
    env.container.config.DEBUG.override(True)

    @bound(env, login_required)
    def handler(user):
        assert isinstance(user, DebugUser)
        assert g.current_user is user
        assert current_user._get_current_object() is user

    with env.app.test_request_context(headers={"Cookie": "debug_user_cookie=1"}):
        handler()


def test_require_login_accepts_refresh_token(context_env):
    env = context_env

    @bound(env, require_login, refresh=True)
    def handler():
        assert current_user._get_current_object() is env.user

    with env.app.test_request_context(headers={"Authorization": f"Bearer {env.refresh}"}):
        handler()


@pytest.mark.parametrize("decorator", [require_login, require_profile, load_profile])
@pytest.mark.parametrize("csrf_protect", [False, True])
def test_csrf_option(context_env, decorator, csrf_protect):
    env = context_env
    handler = Mock(return_value="ok")
    with env.app.test_request_context(method="POST", headers={
        "Cookie": f"access_token_cookie={env.access}; auth_profile=10",
    }):
        if csrf_protect:
            with pytest.raises(CSRFError):
                bound(env, decorator, csrf_protect=True)(handler)()
            handler.assert_not_called()
        else:
            assert bound(env, decorator, csrf_protect=False)(handler)() == "ok"
            handler.assert_called_once_with()


def test_collection_routes_use_context_with_dependency_injection(context_env):
    env = context_env
    collection_service = Mock()
    collection_service.get_collection_by_id_from_user.return_value = SimpleNamespace(id=42)
    context_service = Mock()
    context_service.get.return_value = {}
    lists_service = Mock()
    lists_service.get.return_value = []
    env.container.collection_container.collection_service.override(collection_service)
    env.container.collection_container.collection_context_service.override(context_service)
    env.container.collection_container.profile_collection_service.override(lists_service)
    env.app.register_blueprint(collection_blueprint)
    client = env.app.test_client()

    response = client.get("/collections/42")
    assert response.status_code == 200
    assert response.json["data"]["id"] == 42
    _, collection_id = collection_service.get_collection_by_id_from_user.call_args.args
    assert collection_id == 42

    actors = []
    collection_service.get_collection_by_id_from_user.side_effect = (
        lambda profile, collection_id: actors.append(profile._get_current_object())
        or SimpleNamespace(id=collection_id)
    )
    client.get("/collections/42")
    assert isinstance(actors[-1], AnonymousProfile)
    client.set_cookie("auth_profile", "10")
    headers = {"Authorization": f"Bearer {env.access}"}
    assert client.get("/collections/42", headers=headers).status_code == 200
    assert actors[-1] is env.profile
    lists_service.get.side_effect = lambda actor, target, **kwargs: (
        [] if actor._get_current_object() is env.profile else pytest.fail("Wrong actor")
    )
    assert client.get("/collections", headers=headers).status_code == 200
