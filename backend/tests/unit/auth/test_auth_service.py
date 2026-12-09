import time
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import MagicMock, Mock

import pytest
from flask import Flask

from kanwoo.auth.dto import AuthLoginDTO, AuthRecoveryDTO, AuthRegisterDTO, AuthYandexOauthDTO, AuthYandexOauthUserDTO
from kanwoo.auth.exceptions import AuthEmailAlreadyTakenException, AuthPasswordNotMatchException, AuthWrongVerificationCodeException, VerificationCodeExpiredException
from kanwoo.auth.services import AuthService, HashService, JWTService, OTPService
from kanwoo.exceptions import ApiBadRequest
from kanwoo.cache import RedisCache
from kanwoo.user.exceptions import UserNotFoundException


class MemoryCache:
    def __init__(self):
        self.values = {}
        self.now = 0

    def set(self, key, value, ttl):
        self.values[key] = (value, self.now + ttl)

    def get(self, key):
        value, expires = self.values.get(key, (None, 0))
        return value if self.now < expires else None

    def delete(self, key):
        self.values.pop(key, None)

    def acquire_lock(self, key, **kwargs):
        return True

    def release_lock(self, key):
        pass


@pytest.fixture
def auth_env():
    cache = MemoryCache()
    user = SimpleNamespace(id=7, email="reader@example.com", password=None)
    user_repo = Mock()
    user_repo.get_by_email.return_value = None
    user_repo.create_user.side_effect = lambda value: value
    user_repo.update_user.side_effect = lambda value, data: [setattr(value, key, item) for key, item in data.items()]
    user_service = Mock()
    user_service.system_get_user_by_email.return_value = user
    user_service.get_user_by_id.return_value = user
    user_service.system_create_user.return_value = user
    auth_repo = Mock()
    auth_repo.get_user_by_oauth.return_value = None
    auth_repo.get_oauth_for_user.return_value = None
    oauth = Mock()
    oauth.get_user_info.return_value = AuthYandexOauthUserDTO("reader", "yandex-7", True, None, user.email)
    service = AuthService(
        user_service=user_service, user_repo=user_repo, auth_repo=auth_repo,
        email_service=Mock(), hash_service=HashService(), jwt_service=JWTService("test-secret-for-auth-with-at-least-32-bytes", "HS256"),
        otp_service=OTPService(cache), yandex_oauth_service=oauth, db_transaction=MagicMock(),
    )
    return SimpleNamespace(service=service, cache=cache, user=user, user_repo=user_repo, auth_repo=auth_repo)


def test_otp_is_bound_to_recipient_and_purpose_and_consumed_once(auth_env):
    otp = auth_env.service.otp_service
    code = otp.generate_code("a@example.com", purpose="register")
    assert len(code) == 6 and code.isdigit()
    assert not otp.check_code("a@example.com", "wrong", purpose="register")
    for recipient, purpose in [("b@example.com", "register"), ("a@example.com", "reset_password")]:
        with pytest.raises(VerificationCodeExpiredException):
            otp.consume_code(recipient, code, purpose=purpose)
    otp.consume_code("a@example.com", code, purpose="register")
    with pytest.raises(VerificationCodeExpiredException):
        otp.consume_code("a@example.com", code, purpose="register")


def test_otp_expires_after_five_minutes(auth_env):
    otp = auth_env.service.otp_service
    code = otp.generate_code(auth_env.user.email, "register")
    auth_env.cache.now = 299
    assert otp.check_code(auth_env.user.email, code, "register")
    auth_env.cache.now = 300
    with pytest.raises(VerificationCodeExpiredException):
        otp.consume_code(auth_env.user.email, code, "register")


def test_wrong_otp_does_not_consume_the_valid_code(auth_env):
    otp = auth_env.service.otp_service
    code = otp.generate_code(auth_env.user.email, "register")
    with pytest.raises(AuthWrongVerificationCodeException):
        otp.consume_code(auth_env.user.email, "wrong", "register")
    otp.consume_code(auth_env.user.email, code, "register")


def test_releasing_cache_lock_preserves_a_subsequently_acquired_lock():
    cache = RedisCache()
    original_lock = Mock()
    next_lock = Mock()
    original_lock.release.side_effect = lambda: cache.locks.update({"otp-key": next_lock})
    cache.locks["otp-key"] = original_lock
    cache.release_lock("otp-key")
    assert cache.locks["otp-key"] is next_lock
    original_lock.release.assert_called_once()
    next_lock.release.assert_not_called()


def test_password_registration_adds_login_to_existing_oauth_account(auth_env):
    env = auth_env
    env.user_repo.get_by_email.return_value = env.user
    code = env.service.otp_service.generate_code(env.user.email, "register")
    user, created = env.service.register_user(AuthRegisterDTO(code, env.user.email, "new-password"))
    assert user is env.user and not created
    assert env.service.hash_service.check_password_hash(user.password, "new-password")
    env.service.user_service.system_create_user.assert_not_called()
    env.auth_repo.add_oauth.assert_not_called()


def test_registration_creates_new_account(auth_env):
    env = auth_env
    code = env.service.otp_service.generate_code(env.user.email, "register")
    user, created = env.service.register_user(AuthRegisterDTO(code, env.user.email, "new-password"))
    assert user is env.user and created
    env.service.user_service.system_create_user.assert_called_once()
    env.service.db_transaction.flush.assert_called_once()


@pytest.mark.parametrize("failure", ["wrong", "expired", "different_purpose"])
def test_bad_registration_otp_does_not_change_account(auth_env, failure):
    env = auth_env
    purpose = "reset_password" if failure == "different_purpose" else "register"
    code = env.service.otp_service.generate_code(env.user.email, purpose)
    if failure == "wrong":
        code = "wrong"
    if failure == "expired":
        env.cache.now = 300
    with pytest.raises((AuthWrongVerificationCodeException, VerificationCodeExpiredException)):
        env.service.register_user(AuthRegisterDTO(code, env.user.email, "new-password"))
    env.user_repo.update_user.assert_not_called()
    env.service.user_service.system_create_user.assert_not_called()
    assert env.user.password is None


def test_registration_never_overwrites_existing_password(auth_env):
    env = auth_env
    env.user.password = "existing-hash"
    env.user_repo.get_by_email.return_value = env.user
    code = env.service.otp_service.generate_code(env.user.email, "register")
    with pytest.raises(AuthEmailAlreadyTakenException):
        env.service.register_user(AuthRegisterDTO(code, env.user.email, "new-password"))
    assert env.user.password == "existing-hash"
    env.user_repo.update_user.assert_not_called()


def test_registration_email_can_be_sent_to_oauth_account(auth_env):
    env = auth_env
    env.user_repo.get_by_email.return_value = env.user
    app = Flask("kanwoo", root_path=str(Path(__file__).resolve().parents[3] / "kanwoo"))
    with app.app_context():
        env.service.system_send_email_verification_message(env.user.email)
    env.service.email_service.send_email.assert_called_once()
    assert env.cache.get(f"auth:otp:register:{env.user.email}") is not None


def test_oauth_registration_links_existing_password_account(auth_env):
    env = auth_env
    env.user.password = "existing-hash"
    env.user_repo.get_by_email.return_value = env.user
    user, created, _ = env.service.process_yandex_oauth(AuthYandexOauthDTO("token", "", "", "bearer"))
    assert user is env.user and not created
    assert user.password == "existing-hash"
    env.user_repo.create_user.assert_not_called()
    assert env.auth_repo.add_oauth.call_args.args[0].user_id == user.id


def test_existing_oauth_binding_takes_priority_over_email(auth_env):
    env = auth_env
    env.auth_repo.get_user_by_oauth.return_value = env.user
    user, created, _ = env.service.process_yandex_oauth(AuthYandexOauthDTO("token", "", "", "bearer"))
    assert user is env.user and not created
    env.user_repo.get_by_email.assert_not_called()
    env.auth_repo.add_oauth.assert_not_called()


def test_conflicting_oauth_binding_is_rejected(auth_env):
    env = auth_env
    env.user_repo.get_by_email.return_value = env.user
    env.auth_repo.get_oauth_for_user.return_value = object()
    with pytest.raises(ApiBadRequest):
        env.service.process_yandex_oauth(AuthYandexOauthDTO("token", "", "", "bearer"))
    env.auth_repo.add_oauth.assert_not_called()


@pytest.mark.parametrize("password", [None, "wrong-hash"])
def test_login_rejects_missing_or_incorrect_password(auth_env, password):
    auth_env.user.password = password
    with pytest.raises(AuthPasswordNotMatchException):
        auth_env.service.login_user(AuthLoginDTO(auth_env.user.email, "password"))


@pytest.mark.parametrize("failure", ["wrong", "expired", "register_code"])
def test_invalid_recovery_otp_cannot_issue_token(auth_env, failure):
    env = auth_env
    code = env.service.otp_service.generate_code(env.user.email, "register" if failure == "register_code" else "reset_password")
    if failure == "wrong":
        code = "wrong"
    if failure == "expired":
        env.cache.now = 300
    with pytest.raises((AuthWrongVerificationCodeException, VerificationCodeExpiredException)):
        env.service.get_reset_password_token(env.user.email, code)
    env.user_repo.update_user.assert_not_called()


def test_recovery_token_has_ten_minute_lifetime_and_changes_password(auth_env):
    env = auth_env
    code = env.service.otp_service.generate_code(env.user.email, "reset_password")
    before = int(time.time())
    token = env.service.get_reset_password_token(env.user.email, code)
    data = env.service.jwt_service.decode_jwt(token)
    assert data["purpose"] == "reset_password" and data["user_id"] == env.user.id
    assert before + 600 <= data["exp"] <= int(time.time()) + 600
    assert env.user.password is None
    env.service.system_recovery_password(AuthRecoveryDTO(token, "new-password"))
    assert env.service.hash_service.check_password_hash(env.user.password, "new-password")


@pytest.mark.parametrize("payload", [None, {"purpose": "reset_password", "user_id": 7, "exp": 1}, {"purpose": "access", "user_id": 7, "exp": 9999999999}, {"purpose": "reset_password", "user_id": 7}])
def test_invalid_recovery_token_does_not_change_password(auth_env, payload):
    env = auth_env
    token = env.service.jwt_service.encode_jwt(payload) if payload else "invalid-token"
    with pytest.raises(ApiBadRequest):
        env.service.system_recovery_password(AuthRecoveryDTO(token, "new-password"))
    assert env.user.password is None
    env.user_repo.update_user.assert_not_called()
