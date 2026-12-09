from unittest.mock import create_autospec

from kanwoo import cache
from kanwoo.email import EmailService
from kanwoo.user.models import User


def test_forgot_password(app, container, client, user):
    email_service = create_autospec(EmailService)
    with container.email_service.override(email_service):
        response = client.post("/v1/auth/reset-password/code", json={"email": user.email})
    assert response.status_code == 201
    code = cache.get(f"auth:otp:reset_password:{user.email}")
    assert code is not None
    assert code in email_service.send_email.call_args.kwargs["text"]
    response = client.post("/v1/auth/reset-password/verify", json={"email": user.email, "code": code})
    assert response.status_code == 200
    token = response.json["data"]["token"]
    response = client.post("/v1/auth/reset-password/verify", json={"email": user.email, "code": code})
    assert response.status_code == 400
    assert response.json["error"]["code"] == "code_expired"
    response = client.post("/v1/auth/reset-password/confirm", json={"token": token, "password": "new-password"})
    assert response.status_code == 200
    with app.app_context():
        updated = container.user_container.user_service().get_user_by_id(user.id)
        assert container.auth_container.hash_service().check_password_hash(updated.password, "new-password")
    response = client.post("/v1/auth/login", json={"email": user.email, "password": "new-password"})
    assert response.status_code == 200
