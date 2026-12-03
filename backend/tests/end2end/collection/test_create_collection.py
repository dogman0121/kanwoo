import pytest


pytestmark = pytest.mark.skip(reason="Test implementation pending")


def test_create_collection(
    authorized_client,
    csrf_access_token,
    privacy_id
):
    # Отправить POST /v1/collections с авторизацией, CSRF-токеном, именем и доступным уровнем приватности.
    # Проверить HTTP 201.
    pass
