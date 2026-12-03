import pytest


pytestmark = pytest.mark.skip(reason="Test implementation pending")


def test_unhandled_schema_validation_error_returns_bad_request():
    # Зарегистрировать обработчики ошибок Flask и маршрут с Marshmallow-схемой, где name обязателен.
    # Вызвать маршрут без name и проверить HTTP 400, код bad_request и сообщение в detail.name.
    pass
