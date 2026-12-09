from types import SimpleNamespace
from pathlib import Path
from unittest.mock import Mock

import pytest
from flask import Flask
from sqlalchemy import select

from kanwoo import AppContainer, db, jwt_manager, limiter
from kanwoo.auth.dto import AuthYandexOauthUserDTO
from kanwoo.auth.models import Oauth, OauthType
from kanwoo.auth.routes import bp
from kanwoo.exceptions import setup_exceptions
from kanwoo.user.models import User
from tests.unit.auth.test_auth_service import MemoryCache


@pytest.fixture
def http_env():
    app = Flask("kanwoo", root_path=str(Path(__file__).resolve().parents[3] / "kanwoo"))
    app.config.update(
        TESTING=True, DEBUG=False, SQLALCHEMY_DATABASE_URI="sqlite://",
        SECRET_KEY="http-auth-tests-secret-with-at-least-32-bytes",
        JWT_TOKEN_LOCATION=["cookies"], JWT_COOKIE_SECURE=False,
        AUTH_PROFILE_COOKIE_NAME="auth_profile_id", RATELIMIT_ENABLED=False,
    )
    db.init_app(app)
    jwt_manager.init_app(app)
    limiter.init_app(app)
    app.register_blueprint(bp, url_prefix="/v1/auth")
    setup_exceptions(app)
    container = AppContainer()
    container.config.from_dict(app.config)
    container.db_session.override(db.session)
    cache = MemoryCache()
    container.cache.override(cache)
    email_service = Mock()
    container.email_service.override(email_service)
    profile_service = Mock()
    profile = SimpleNamespace(id=11, name="reader", slug="reader")
    profile_service.system_create_profile.return_value = profile
    profile_service.select_profile.return_value = profile
    profile_service.user_get_user_profiles.return_value = []
    container.profile_container.profile_auth_service.override(profile_service)
    oauth = Mock()
    oauth.get_user_info.return_value = AuthYandexOauthUserDTO("reader", "yandex-1", True, None, "reader@example.com")
    container.auth_container.yandex_oauth_service.override(oauth)
    container.wire(packages=["kanwoo.auth.handlers"], modules=["kanwoo.auth.middleware"])
    with app.app_context():
        tables = [User.__table__, OauthType.__table__, Oauth.__table__]
        db.metadata.create_all(db.engine, tables=tables)
        db.session.add(OauthType(id=1, name="Yandex"))
        db.session.commit()
        yield SimpleNamespace(
            app=app, client=app.test_client(), container=container,
            cache=cache, profile_service=profile_service, email_service=email_service,
        )
        db.session.remove()
        db.metadata.drop_all(db.engine, tables=tables)
    container.unwire()


def add_user(env, password=None, oauth=False):
    user = User(email="reader@example.com", password=password)
    db.session.add(user)
    db.session.flush()
    if oauth:
        db.session.add(Oauth(user_id=user.id, oauth_type_id=1, oauth_user_id="yandex-1"))
    db.session.commit()
    return user


def assert_auth_cookies(response):
    cookies = response.headers.getlist("Set-Cookie")
    for name in ["access_token_cookie", "refresh_token_cookie", "csrf_access_token", "csrf_refresh_token"]:
        assert any(cookie.startswith(name + "=") for cookie in cookies)


def test_registration_creates_and_selects_profile(http_env):
    env = http_env
    code = env.container.auth_container.otp_service().generate_code("reader@example.com", "register")
    response = env.client.post("/v1/auth/register/confirm", json={"email": "reader@example.com", "password": "new-password", "name": "reader", "code": code})
    assert response.status_code == 200, response.json
    assert response.json["data"][0]["id"] == 11
    assert response.json["metadata"]["created"] is True
    assert len(db.session.scalars(select(User)).all()) == 1
    env.profile_service.system_create_profile.assert_called_once()
    env.profile_service.select_profile.assert_called_once()
    assert_auth_cookies(response)
    assert any(value.startswith("auth_profile_id=11;") for value in response.headers.getlist("Set-Cookie"))


@pytest.mark.parametrize("name", ["Иван Петров", "Reader With Spaces", "!!!"])
def test_registration_accepts_free_form_profile_name(http_env, name):
    env = http_env
    code = env.container.auth_container.otp_service().generate_code("reader@example.com", "register")
    response = env.client.post("/v1/auth/register/confirm", json={
        "email": "reader@example.com", "password": "new-password", "name": name, "code": code,
    })
    assert response.status_code == 200, response.json
    dto = env.profile_service.system_create_profile.call_args.args[0]
    assert dto.name == dto.slug == name


@pytest.mark.parametrize("name", ["", "   ", "a" * 33, None])
def test_registration_rejects_invalid_profile_name_before_creating_account(http_env, name):
    env = http_env
    response = env.client.post("/v1/auth/register/confirm", json={
        "email": "reader@example.com", "password": "new-password", "name": name, "code": 123456,
    })
    assert response.status_code == 400
    assert "name" in response.json["error"]["detail"]
    env.profile_service.system_create_profile.assert_not_called()
    assert db.session.scalar(select(User)) is None


def test_password_registration_preserves_oauth_account_and_profiles(http_env):
    env = http_env
    user = add_user(env, oauth=True)
    code = env.container.auth_container.otp_service().generate_code(user.email, "register")
    response = env.client.post("/v1/auth/register/confirm", json={"email": user.email, "password": "new-password", "name": "reader", "code": code})
    assert response.status_code == 200, response.json
    assert response.json["data"] == [] and response.json["metadata"]["created"] is False
    assert len(db.session.scalars(select(User)).all()) == 1
    assert db.session.scalar(select(Oauth)).user_id == user.id
    assert user.password is not None
    env.profile_service.system_create_profile.assert_not_called()
    env.profile_service.select_profile.assert_not_called()
    assert_auth_cookies(response)


def test_oauth_registration_preserves_password_account_and_profiles(http_env):
    env = http_env
    user = add_user(env, password="original-hash")
    response = env.client.post("/v1/auth/login/oauth/yandex", json={"access_token": "provider-token"})
    assert response.status_code == 200, response.json
    assert response.json["data"] == [] and response.json["metadata"]["created"] is False
    assert user.password == "original-hash"
    assert db.session.scalar(select(Oauth)).user_id == user.id
    assert len(db.session.scalars(select(User)).all()) == 1
    env.profile_service.system_create_profile.assert_not_called()
    assert_auth_cookies(response)


def test_initial_oauth_registration_returns_profile_without_selecting(http_env):
    env = http_env
    env.profile_service.user_get_user_profiles.return_value = [SimpleNamespace(id=11)]
    response = env.client.post("/v1/auth/login/oauth/yandex", json={"access_token": "provider-token"})
    assert response.status_code == 200, response.json
    assert response.json["data"] == [{"id": 11}]
    assert response.json["metadata"]["created"] is True
    env.profile_service.system_create_profile.assert_called_once()
    env.profile_service.select_profile.assert_not_called()
    assert not any(value.startswith("auth_profile_id=") for value in response.headers.getlist("Set-Cookie"))


def test_failed_profile_creation_rolls_back_registration(http_env):
    env = http_env
    code = env.container.auth_container.otp_service().generate_code("reader@example.com", "register")
    env.profile_service.system_create_profile.side_effect = ValueError("profile failure")
    response = env.client.post("/v1/auth/register/confirm", json={"email": "reader@example.com", "password": "new-password", "name": "reader", "code": code})
    assert response.status_code == 500
    assert db.session.scalar(select(User)) is None
    assert not response.headers.getlist("Set-Cookie")


@pytest.mark.parametrize("failure", ["wrong", "expired"])
def test_invalid_registration_code_does_not_create_account(http_env, failure):
    env = http_env
    code = env.container.auth_container.otp_service().generate_code("reader@example.com", "register")
    if failure == "wrong":
        code = 100000 if code != "100000" else 100001
    else:
        env.cache.now = 300
    response = env.client.post("/v1/auth/register/confirm", json={"email": "reader@example.com", "password": "new-password", "name": "reader", "code": code})
    assert response.status_code == 400
    assert response.json["error"]["code"] == ("invalid_code" if failure == "wrong" else "code_expired")
    assert db.session.scalar(select(User)) is None
    env.profile_service.system_create_profile.assert_not_called()
    assert not response.headers.getlist("Set-Cookie")


def test_password_reset_through_http_entry_points(http_env):
    env = http_env
    user = add_user(env, password="old-hash")
    response = env.client.post("/v1/auth/reset-password/code", json={"email": user.email})
    assert response.status_code == 201, response.json
    code = env.cache.get(f"auth:otp:reset_password:{user.email}")
    assert code in env.email_service.send_email.call_args.kwargs["text"]
    response = env.client.post("/v1/auth/reset-password/verify", json={"email": user.email, "code": code})
    assert response.status_code == 200, response.json
    assert user.password == "old-hash"
    token = response.json["data"]["token"]
    response = env.client.post("/v1/auth/reset-password/confirm", json={"token": token, "password": "new-password"})
    assert response.status_code == 200, response.json
    response = env.client.post("/v1/auth/login", json={"email": user.email, "password": "new-password"})
    assert response.status_code == 200, response.json
    assert response.json["data"] == []
    assert_auth_cookies(response)
    env.profile_service.select_profile.assert_not_called()


@pytest.mark.parametrize("path,method", [("/register", "post"), ("/forgot", "post"), ("/recovery", "post"), ("/password", "put")])
def test_legacy_routes_are_removed(http_env, path, method):
    response = getattr(http_env.client, method)("/v1/auth" + path, json={})
    assert response.status_code == 404


def test_invalid_login_does_not_issue_cookies(http_env):
    response = http_env.client.post("/v1/auth/login", json={"email": "missing@example.com", "password": "wrong"})
    assert response.status_code == 400
    assert response.json["error"]["code"] == "invalid_credentials"
    assert not response.headers.getlist("Set-Cookie")


@pytest.mark.parametrize("failure", ["wrong", "expired"])
def test_invalid_reset_otp_returns_error_without_changing_password(http_env, failure):
    env = http_env
    user = add_user(env, password="old-hash")
    code = env.container.auth_container.otp_service().generate_code(user.email, "reset_password")
    if failure == "wrong":
        code = 100000 if code != "100000" else 100001
    else:
        env.cache.now = 300
    response = env.client.post("/v1/auth/reset-password/verify", json={"email": user.email, "code": code})
    assert response.status_code == 400
    assert response.json["error"]["code"] == ("invalid_code" if failure == "wrong" else "code_expired")
    assert user.password == "old-hash"
    assert "data" not in response.json


@pytest.mark.parametrize("payload", [None, {"user_id": 1, "purpose": "reset_password", "exp": 1}, {"user_id": 1, "purpose": "access", "exp": 9999999999}])
def test_invalid_reset_token_returns_error_and_preserves_password(http_env, payload):
    env = http_env
    user = add_user(env, password="old-hash")
    token = env.container.auth_container.jwt_service().encode_jwt(payload) if payload else "invalid-token"
    response = env.client.post("/v1/auth/reset-password/confirm", json={"token": token, "password": "new-password"})
    assert response.status_code == 400
    assert response.json["error"]["code"] in ("invalid_token", "token_expired")
    assert user.password == "old-hash"


def test_refresh_change_password_and_logout_preserve_session_contract(http_env):
    env = http_env
    hashes = env.container.auth_container.hash_service()
    user = add_user(env, password=hashes.generate_password_hash("old-password"))
    response = env.client.post("/v1/auth/login", json={"email": user.email, "password": "old-password"})
    assert response.status_code == 200
    refresh_csrf = env.client.get_cookie("csrf_refresh_token").value
    response = env.client.post("/v1/auth/refresh", headers={"X-CSRF-TOKEN": refresh_csrf})
    assert response.status_code == 200, response.json
    assert_auth_cookies(response)
    access_csrf = env.client.get_cookie("csrf_access_token").value
    response = env.client.put("/v1/auth/change-password", headers={"X-CSRF-TOKEN": access_csrf}, json={"old_password": "wrong", "new_password": "new-password"})
    assert response.status_code == 400
    assert hashes.check_password_hash(user.password, "old-password")
    response = env.client.put("/v1/auth/change-password", headers={"X-CSRF-TOKEN": access_csrf}, json={"old_password": "old-password", "new_password": "new-password"})
    assert response.status_code == 200, response.json
    assert hashes.check_password_hash(user.password, "new-password")
    response = env.client.post("/v1/auth/logout")
    assert response.status_code == 200
    for name in ["access_token_cookie", "refresh_token_cookie", "csrf_access_token", "csrf_refresh_token"]:
        assert env.client.get_cookie(name) is None
