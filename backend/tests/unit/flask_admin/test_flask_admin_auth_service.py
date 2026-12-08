import json
from unittest.mock import create_autospec
from uuid import UUID

import pytest

from kanwoo import AppContainer
from kanwoo.cache import CacheMixin
from kanwoo.flask_admin.dto import FlaskAdminAuthDTO


@pytest.fixture()
def cache_mock():
    return create_autospec(CacheMixin)


@pytest.fixture()
def flask_admin_auth_service(cache_mock):
    container = AppContainer()
    container.config.from_dict({
        "FLASK_ADMIN_LOGIN": "admin",
        "FLASK_ADMIN_PASSWORD": "admin-password",
    })

    with container.cache.override(cache_mock):
        yield container.flask_admin_container.flask_admin_auth_service()


def test_auth_with_correct_credentials_returns_session_id_and_caches_ip_and_user_agent_for_15_minutes(
    flask_admin_auth_service, cache_mock
):
    session_id = flask_admin_auth_service.auth(
        "admin", "admin-password",
        FlaskAdminAuthDTO(ip_address="127.0.0.1", user_agent="Test browser"),
    )

    assert str(UUID(session_id)) == session_id
    cache_mock.set.assert_called_once_with(
        f"flask_admin:sessions:{session_id}",
        json.dumps({"ip_address": "127.0.0.1", "user_agent": "Test browser"}),
        900,
    )


@pytest.mark.parametrize("dto, expected_session", [
    pytest.param(
        FlaskAdminAuthDTO(),
        {"ip_address": None, "user_agent": None},
        id="both_fields_omitted",
    ),
    pytest.param(
        FlaskAdminAuthDTO(user_agent="Test browser"),
        {"ip_address": None, "user_agent": "Test browser"},
        id="ip_address_omitted",
    ),
    pytest.param(
        FlaskAdminAuthDTO(ip_address="127.0.0.1"),
        {"ip_address": "127.0.0.1", "user_agent": None},
        id="user_agent_omitted",
    ),
])
def test_auth_with_omitted_optional_dto_fields_creates_session_and_caches_none_for_omitted_fields(
    flask_admin_auth_service, cache_mock, dto, expected_session
):
    session_id = flask_admin_auth_service.auth("admin", "admin-password", dto)

    cache_mock.set.assert_called_once_with(
        f"flask_admin:sessions:{session_id}", json.dumps(expected_session), 900
    )


@pytest.mark.parametrize("login, password", [
    ("wrong-login", "admin-password"),
    ("admin", "wrong-password"),
    ("", ""),
])
def test_auth_with_incorrect_credentials_raises_value_error_and_does_not_cache_session(
    flask_admin_auth_service, cache_mock, login, password
):
    with pytest.raises(ValueError):
        flask_admin_auth_service.auth(login, password, FlaskAdminAuthDTO())

    cache_mock.set.assert_not_called()


@pytest.mark.parametrize("config_key, value", [
    ("FLASK_ADMIN_LOGIN", None),
    ("FLASK_ADMIN_PASSWORD", None),
    ("FLASK_ADMIN_LOGIN", ""),
    ("FLASK_ADMIN_PASSWORD", ""),
])
def test_auth_with_unconfigured_credentials_raises_value_error_and_does_not_cache_session(
    flask_admin_auth_service, cache_mock, config_key, value
):
    flask_admin_auth_service.config[config_key] = value

    with pytest.raises(ValueError):
        flask_admin_auth_service.auth(
            "admin", "admin-password", FlaskAdminAuthDTO()
        )

    cache_mock.set.assert_not_called()


def test_get_with_existing_session_returns_ip_and_user_agent_dictionary(
    flask_admin_auth_service, cache_mock
):
    session = {"ip_address": "127.0.0.1", "user_agent": "Test browser"}
    cache_mock.get.return_value = json.dumps(session)

    result = flask_admin_auth_service.get("session-id")

    assert result == session
    cache_mock.get.assert_called_once_with("flask_admin:sessions:session-id")


def test_get_with_missing_or_expired_session_raises_key_error(
    flask_admin_auth_service, cache_mock
):
    cache_mock.get.return_value = None

    with pytest.raises(KeyError) as error:
        flask_admin_auth_service.get("session-id")

    assert error.value.args == ("session-id",)


def test_check_with_existing_session_returns_true(flask_admin_auth_service, cache_mock):
    cache_mock.get.return_value = json.dumps({
        "ip_address": "127.0.0.1", "user_agent": "Test browser"
    })

    assert flask_admin_auth_service.check("session-id") is True


def test_check_with_missing_or_expired_session_returns_false(
    flask_admin_auth_service, cache_mock
):
    cache_mock.get.return_value = None

    assert flask_admin_auth_service.check("session-id") is False


@pytest.mark.parametrize("session_id", [None, ""])
def test_get_without_session_id_raises_key_error_without_reading_cache(
    flask_admin_auth_service, cache_mock, session_id
):
    with pytest.raises(KeyError):
        flask_admin_auth_service.get(session_id)

    cache_mock.get.assert_not_called()


@pytest.mark.parametrize("session_id", [None, ""])
def test_check_without_session_id_returns_false_without_reading_cache(
    flask_admin_auth_service, cache_mock, session_id
):
    assert flask_admin_auth_service.check(session_id) is False

    cache_mock.get.assert_not_called()
