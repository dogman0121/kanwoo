import re

import pytest

from kanwoo import db
from kanwoo.user.models import User


@pytest.fixture()
def user_create_form_csrf_token(anonymous_client):
    response = anonymous_client.get("/flask-admin/user/new/")
    assert response.status_code == 200
    token_field = re.search(
        r'name="csrf_token"[^>]*value="([^"]+)"', response.get_data(as_text=True)
    )
    assert token_field is not None
    return token_field.group(1)


@pytest.mark.parametrize("csrf_data", [
    pytest.param({}, id="missing_token"),
    pytest.param({"csrf_token": "invalid-token"}, id="invalid_token"),
])
def test_create_user_without_valid_csrf_token_returns_form_and_does_not_save_user(
    app, anonymous_client, user_create_form_csrf_token, csrf_data
):
    response = anonymous_client.post(
        "/flask-admin/user/new/",
        data={"email": "csrf-test@example.com", "password": "password", **csrf_data},
    )

    assert response.status_code == 200
    assert b'name="csrf_token"' in response.data
    with app.app_context():
        assert db.session.query(User).filter_by(email="csrf-test@example.com").count() == 0


def test_create_user_with_valid_csrf_token_redirects_to_list_and_saves_user(
    app, anonymous_client, user_create_form_csrf_token
):
    response = anonymous_client.post(
        "/flask-admin/user/new/",
        data={
            "email": "csrf-test@example.com",
            "password": "password",
            "csrf_token": user_create_form_csrf_token,
        },
    )

    assert response.status_code == 302
    assert response.location == "/flask-admin/user/"
    with app.app_context():
        assert db.session.query(User).filter_by(email="csrf-test@example.com").count() == 1


@pytest.mark.parametrize("path", [
    "/flask-admin/", "/flask-admin/login", "/flask-admin/user/new/",
])
def test_admin_responses_do_not_allow_cross_origin_reads_and_require_same_origin_resources(
    anonymous_client, path
):
    response = anonymous_client.get(path, headers={"Origin": "https://other.example"})

    assert "Access-Control-Allow-Origin" not in response.headers
    assert "Access-Control-Allow-Credentials" not in response.headers
    assert response.headers["Cross-Origin-Resource-Policy"] == "same-origin"


def test_admin_preflight_does_not_authorize_cross_origin_post_from_frontend(anonymous_client):
    response = anonymous_client.options(
        "/flask-admin/user/new/",
        headers={
            "Origin": "http://localhost:3000",
            "Access-Control-Request-Method": "POST",
            "Access-Control-Request-Headers": "Content-Type",
        },
    )

    assert "Access-Control-Allow-Origin" not in response.headers
    assert "Access-Control-Allow-Methods" not in response.headers


def test_api_responses_keep_frontend_cors_headers_without_admin_security_policies(anonymous_client):
    response = anonymous_client.options(
        "/v1/auth/login", headers={"Origin": "http://localhost:3000"}
    )

    assert response.headers["Access-Control-Allow-Origin"] == "http://localhost:3000"
    assert response.headers["Access-Control-Allow-Credentials"] == "true"
    assert "Cross-Origin-Resource-Policy" not in response.headers
    assert "Content-Security-Policy" not in response.headers


@pytest.mark.parametrize("path", ["/flask-admin/login", "/flask-admin/user/new/"])
def test_admin_page_uses_csp_nonces_and_loads_scripts_and_styles_from_same_origin(
    anonymous_client, path
):
    response = anonymous_client.get(path)

    assert response.status_code == 200
    policy = response.headers["Content-Security-Policy"]
    assert "default-src 'self'" in policy
    assert "object-src 'none'" in policy
    assert "form-action 'self'" in policy
    assert "frame-ancestors 'self'" in policy
    assert "Content-Security-Policy-Report-Only" not in response.headers
    script_policy = next(
        part.strip() for part in policy.split(";") if part.strip().startswith("script-src ")
    )
    style_policy = next(
        part.strip() for part in policy.split(";") if part.strip().startswith("style-src ")
    )
    nonce = re.search(r"'nonce-([^']+)'", script_policy).group(1)
    assert f"'nonce-{nonce}'" in style_policy
    assert "'unsafe-inline'" not in script_policy

    html = response.get_data(as_text=True)
    resource_tags = re.findall(r"<(?:script|style)\b[^>]*>", html)
    assert resource_tags
    for tag in resource_tags:
        assert f'nonce="{nonce}"' in tag

    resource_urls = re.findall(r'<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"', html)
    assert resource_urls
    for url in resource_urls:
        assert url.startswith("/flask-admin/static/")


def test_admin_csp_nonce_changes_between_requests(anonymous_client):
    first_response = anonymous_client.get("/flask-admin/login")
    second_response = anonymous_client.get("/flask-admin/login")

    first_nonce = re.search(
        r"'nonce-([^']+)'", first_response.headers["Content-Security-Policy"]
    ).group(1)
    second_nonce = re.search(
        r"'nonce-([^']+)'", second_response.headers["Content-Security-Policy"]
    ).group(1)
    assert first_nonce != second_nonce


def test_admin_static_javascript_is_served_with_csp_and_same_origin_resource_policy(anonymous_client):
    response = anonymous_client.get("/flask-admin/static/admin/js/helpers.js")

    assert response.status_code == 200
    assert response.mimetype in {"text/javascript", "application/javascript"}
    assert response.data
    assert "script-src 'self'" in response.headers["Content-Security-Policy"]
    assert response.headers["Cross-Origin-Resource-Policy"] == "same-origin"
