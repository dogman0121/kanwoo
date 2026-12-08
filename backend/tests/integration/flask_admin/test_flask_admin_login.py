import json

import pytest

from kanwoo import cache
from kanwoo.flask_admin.dto import FlaskAdminAuthDTO


@pytest.fixture()
def flask_admin_auth_service(container):
    with (
        container.config.FLASK_ADMIN_LOGIN.override("admin"),
        container.config.FLASK_ADMIN_PASSWORD.override("admin-password"),
    ):
        yield container.flask_admin_container.flask_admin_auth_service()


def test_login_page_has_login_and_password_fields(anonymous_client):
    response = anonymous_client.get("/flask-admin/login")

    assert response.status_code == 200
    assert b'name="login"' in response.data
    assert b'name="password"' in response.data


def test_login_with_correct_credentials_sets_cookie_redirects_to_index_and_caches_session_for_15_minutes(
    anonymous_client, flask_admin_auth_service
):
    response = anonymous_client.post(
        "/flask-admin/login",
        data={"login": "admin", "password": "admin-password"},
        headers={"User-Agent": "Test browser"},
    )

    assert response.status_code == 302
    assert response.location == "/flask-admin/"
    session_cookie = anonymous_client.get_cookie("flask_admin_session")
    assert session_cookie is not None
    assert session_cookie.http_only is True
    assert session_cookie.max_age == 900

    session_key = f"flask_admin:sessions:{session_cookie.value}"
    assert json.loads(cache.get(session_key)) == {
        "ip_address": "127.0.0.1", "user_agent": "Test browser"
    }
    assert 0 < cache.redis.ttl(session_key) <= 900
    assert flask_admin_auth_service.check(session_cookie.value) is True


def test_login_with_incorrect_password_redirects_to_login_without_setting_session_cookie(
    anonymous_client, flask_admin_auth_service
):
    response = anonymous_client.post(
        "/flask-admin/login", data={"login": "admin", "password": "wrong-password"}
    )

    assert response.status_code == 302
    assert response.location == "/flask-admin/login"
    assert anonymous_client.get_cookie("flask_admin_session") is None


def test_check_after_session_expires_in_redis_returns_false_and_get_raises_key_error(
    flask_admin_auth_service
):
    session_id = flask_admin_auth_service.auth(
        "admin", "admin-password",
        FlaskAdminAuthDTO(ip_address="127.0.0.1", user_agent="Test browser"),
    )
    cache.redis.pexpire(f"flask_admin:sessions:{session_id}", 0)

    assert flask_admin_auth_service.check(session_id) is False
    with pytest.raises(KeyError):
        flask_admin_auth_service.get(session_id)


def test_index_without_session_redirects_to_login_and_opens_login_page_without_redirect_loop(
    anonymous_client
):
    response = anonymous_client.get("/flask-admin/", follow_redirects=True)

    assert len(response.history) == 1
    assert response.history[0].status_code == 302
    assert response.history[0].location == "/flask-admin/login"
    assert response.status_code == 200
    assert response.request.path == "/flask-admin/login"
    assert b'name="login"' in response.data


def test_index_with_unknown_session_cookie_redirects_to_login(anonymous_client):
    anonymous_client.set_cookie("flask_admin_session", "unknown-session")

    response = anonymous_client.get("/flask-admin/")

    assert response.status_code == 302
    assert response.location == "/flask-admin/login"


def test_index_with_expired_session_redirects_to_login(
    anonymous_client, flask_admin_auth_service
):
    session_id = flask_admin_auth_service.auth("admin", "admin-password", FlaskAdminAuthDTO())
    anonymous_client.set_cookie("flask_admin_session", session_id)
    cache.redis.pexpire(f"flask_admin:sessions:{session_id}", 0)

    response = anonymous_client.get("/flask-admin/")

    assert response.status_code == 302
    assert response.location == "/flask-admin/login"


def test_index_after_successful_login_opens_with_valid_session_cookie(
    anonymous_client, flask_admin_auth_service
):
    response = anonymous_client.post(
        "/flask-admin/login",
        data={"login": "admin", "password": "admin-password"},
        follow_redirects=True,
    )

    assert len(response.history) == 1
    assert response.history[0].location == "/flask-admin/"
    assert response.status_code == 200
    assert response.request.path == "/flask-admin/"
