from unittest.mock import create_autospec
import pytest
import random
import re

from kanwoo import cache
from kanwoo.email import EmailService
from kanwoo.auth.services import OTPService

def test_get_email_verification_code(app, container):
    email_param = "a@email.com"

    mock_email_service = create_autospec(EmailService)

    with container.email_service.override(mock_email_service):
        auth_service = container.auth_container.auth_service()

        with app.app_context():
            auth_service.system_send_email_verification_message(email_param)

    mock_email_service.send_email.assert_called()
    assert cache.get(f"auth:otp:register:{email_param}") != None


@pytest.mark.parametrize("run", range(5))
def test_register_with_long_name(container, client, faker, run):
    code = random.randint(100000, 999999)
    login = "a" * random.randint(65, 1000)
    email = faker.email()
    password = faker.password()

    mock_email_service = create_autospec(EmailService)
    mock_otp_service = create_autospec(OTPService)

    mock_otp_service.consume_code.return_value = True
    with (
        container.email_service.override(mock_email_service),
        container.auth_container.otp_service.override(mock_otp_service)
    ):
        response = client.post(
            "/v1/auth/register/confirm",
            json={
                "code": code,
                "name": login,
                "email": email,
                "password": password
            }
        )

        assert response.status_code == 400


@pytest.mark.parametrize("run", range(5))
def test_register_with_empty_name(container, client, faker, run):
    code = random.randint(100000, 999999)
    login = ""
    email = faker.email()
    password = faker.password()

    mock_email_service = create_autospec(EmailService)
    mock_otp_service = create_autospec(OTPService)

    mock_otp_service.consume_code.return_value = True
    with (
        container.email_service.override(mock_email_service),
        container.auth_container.otp_service.override(mock_otp_service)
    ):
        response = client.post(
            "/v1/auth/register/confirm",
            json={
                "code": code,
                "name": login,
                "email": email,
                "password": password
            }
        )

        assert response.status_code == 400


@pytest.mark.parametrize("run", range(5))
def test_register_with_empty_email(container, client, faker, run):
    code = random.randint(100000, 999999)
    login = faker.user_name()
    email = ""
    password = faker.password()

    mock_email_service = create_autospec(EmailService)
    mock_otp_service = create_autospec(OTPService)

    mock_otp_service.consume_code.return_value = True
    with (
        container.email_service.override(mock_email_service),
        container.auth_container.otp_service.override(mock_otp_service)
    ):
        response = client.post(
            "/v1/auth/register/confirm",
            json={
                "code": code,
                "name": login,
                "email": email,
                "password": password
            }
        )

        assert response.status_code == 400

@pytest.mark.parametrize("run", range(5))
def test_register_with_empty_password(container, client, faker, run):
    code = random.randint(100000, 999999)
    login = faker.user_name()
    email = faker.email()
    password = ""

    mock_email_service = create_autospec(EmailService)
    mock_otp_service = create_autospec(OTPService)

    mock_otp_service.consume_code.return_value = True
    with (
        container.email_service.override(mock_email_service),
        container.auth_container.otp_service.override(mock_otp_service)
    ):
        response = client.post(
            "/v1/auth/register/confirm",
            json={
                "code": code,
                "name": login,
                "email": email,
                "password": password
            }
        )

        assert response.status_code == 400

@pytest.mark.parametrize("run", range(5))
def test_register_with_existed_email(container, client, user, run):
    code = random.randint(100000, 999999)
    login = "new_profile"
    email = user.email
    password = "test-password"

    mock_email_service = create_autospec(EmailService)
    mock_otp_service = create_autospec(OTPService)

    mock_otp_service.consume_code.return_value = True
    with (
        container.email_service.override(mock_email_service),
        container.auth_container.otp_service.override(mock_otp_service)
    ):
        response = client.post(
            "/v1/auth/register/confirm",
            json={
                "code": code,
                "name": login,
                "email": email,
                "password": password
            }
        )

        assert response.status_code == 400
        assert response.get_json()["error"]["detail"] == {
            "email": ["User with email already exists"]
        }

@pytest.mark.parametrize("run", range(5))
def test_register_with_duplicate_name(container, client, profile_id, run):
    code = random.randint(100000, 999999)
    login = "test"
    email = "new@example.com"
    password = "test-password"

    mock_email_service = create_autospec(EmailService)
    mock_otp_service = create_autospec(OTPService)

    mock_otp_service.consume_code.return_value = True
    with (
        container.email_service.override(mock_email_service),
        container.auth_container.otp_service.override(mock_otp_service)
    ):
        response = client.post(
            "/v1/auth/register/confirm",
            json={
                "code": code,
                "name": login,
                "email": email,
                "password": password
            }
        )

        assert response.status_code == 200
        assert re.fullmatch(r"test-[0-9a-f]{4}", response.get_json()["data"][0]["slug"])
        assert response.get_json()["data"][0]["name"] == "test"


def test_add_password_preserves_account_oauth_and_profiles(app, container, client, user, profile_id):
    from sqlalchemy import select
    from kanwoo import db
    from kanwoo.auth.models import Oauth, OauthType
    from kanwoo.user.models import User
    from kanwoo.profile.models import Profile

    with app.app_context():
        account = db.session.get(User, user.id)
        account.password = None
        db.session.add(OauthType(id=1, name="Yandex"))
        db.session.add(Oauth(user_id=user.id, oauth_type_id=1, oauth_user_id="yandex-existing"))
        db.session.commit()
    otp = container.auth_container.otp_service().generate_code(user.email, "register")
    response = client.post("/v1/auth/register/confirm", json={"code": otp, "email": user.email, "password": "new-password", "name": "unused_profile"})
    assert response.status_code == 200, response.json
    assert response.json["metadata"]["created"] is False
    assert [profile["id"] for profile in response.json["data"]] == [profile_id]
    with app.app_context():
        assert len(db.session.scalars(select(User)).all()) == 1
        assert len(db.session.scalars(select(Profile)).all()) == 1
        assert db.session.scalar(select(Oauth)).oauth_user_id == "yandex-existing"
        account = db.session.get(User, user.id)
        assert container.auth_container.hash_service().check_password_hash(account.password, "new-password")


def test_add_oauth_preserves_account_password_and_profiles(app, container, client, user, profile_id):
    from unittest.mock import Mock
    from sqlalchemy import select
    from kanwoo import db
    from kanwoo.auth.models import Oauth, OauthType
    from kanwoo.auth.dto import AuthYandexOauthUserDTO
    from kanwoo.user.models import User
    from kanwoo.profile.models import Profile

    with app.app_context():
        password = db.session.get(User, user.id).password
        db.session.add(OauthType(id=1, name="Yandex"))
        db.session.commit()
    oauth_service = Mock()
    oauth_service.get_user_info.return_value = AuthYandexOauthUserDTO("reader", "yandex-new", True, None, user.email)
    with container.auth_container.yandex_oauth_service.override(oauth_service):
        response = client.post("/v1/auth/login/oauth/yandex", json={"access_token": "provider-token"})
    assert response.status_code == 200, response.json
    assert response.json["metadata"]["created"] is False
    assert [profile["id"] for profile in response.json["data"]] == [profile_id]
    with app.app_context():
        assert len(db.session.scalars(select(User)).all()) == 1
        assert len(db.session.scalars(select(Profile)).all()) == 1
        assert db.session.scalar(select(Oauth)).user_id == user.id
        assert db.session.get(User, user.id).password == password


@pytest.mark.parametrize("name,base_slug", [("Иван Петров", "ivan-petrov"), ("!!!", "profile")])
def test_registration_allows_duplicate_names(app, container, client, name, base_slug):
    from sqlalchemy import select
    from kanwoo import db
    from kanwoo.profile.models import Profile

    profiles = []
    for email in ["first@example.com", "second@example.com"]:
        code = container.auth_container.otp_service().generate_code(email, "register")
        response = client.post("/v1/auth/register/confirm", json={
            "code": code, "email": email, "password": "new-password", "name": name,
        })
        assert response.status_code == 200, response.json
        profiles.append(response.json["data"][0])
    assert profiles[0]["name"] == profiles[1]["name"] == name
    assert profiles[0]["slug"] == base_slug
    assert re.fullmatch(base_slug + r"-[0-9a-f]{4}", profiles[1]["slug"])
    with app.app_context():
        assert len(db.session.scalars(select(Profile).where(Profile.name == name)).all()) == 2


def test_registration_retries_slug_taken_after_availability_check(app, container, client, monkeypatch):
    from sqlalchemy import select
    from kanwoo import db
    from kanwoo.profile.models import Profile
    from kanwoo.profile.services import ProfileCRUDService
    from kanwoo.user.models import User

    with app.app_context():
        db.session.add(Profile(name="Reader", slug="reader", owner_id=None, creator_id=None))
        db.session.commit()
    original_get_slug = ProfileCRUDService._get_slug
    attempts = []

    def stale_first_candidate(service, name):
        attempts.append(name)
        return "reader" if len(attempts) == 1 else original_get_slug(service, name)

    monkeypatch.setattr(ProfileCRUDService, "_get_slug", stale_first_candidate)
    email = "concurrent@example.com"
    code = container.auth_container.otp_service().generate_code(email, "register")
    response = client.post("/v1/auth/register/confirm", json={
        "code": code, "email": email, "password": "new-password", "name": "Reader",
    })
    assert response.status_code == 200, response.json
    assert re.fullmatch(r"reader-[0-9a-f]{4}", response.json["data"][0]["slug"])
    assert len(attempts) == 2
    with app.app_context():
        user = db.session.scalar(select(User).where(User.email == email))
        profile = db.session.get(Profile, response.json["data"][0]["id"])
        assert profile.owner_id == user.id


def test_additional_profile_requires_only_name(authorized_client):
    for _ in range(2):
        response = authorized_client.post("/v1/profiles", data={"name": "Иван Петров"},
            headers={"X-CSRF-TOKEN": authorized_client.get_cookie("csrf_access_token").value})
        assert response.status_code == 200, response.json
        assert response.json["data"]["name"] == "Иван Петров"
        slug = response.json["data"]["slug"]
        assert re.fullmatch(r"ivan-petrov(?:-[0-9a-f]{4})?", slug)
        if _ == 0:
            first_slug = slug
        else:
            assert slug != first_slug
