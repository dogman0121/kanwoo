import pytest


pytestmark = pytest.mark.skip(reason="Test implementation pending")


def test_app_signs_s3_urls_without_environment_config(monkeypatch, tmp_path):
    # Очистить переменные S3_* и FLASK_S3_* и задать временный каталог логов.
    # Создать приложение с TestConfig и получить подписанную ссылку для pages/example.webp.
    # Проверить адрес 127.0.0.1:9000 и путь /kanwoo-test/pages/example.webp.
    pass
