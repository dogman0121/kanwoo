from urllib.parse import urlsplit

from kanwoo import create_app
from tests import TestConfig


def test_app_signs_s3_urls_without_environment_config(monkeypatch, tmp_path):
    for setting in (
        "S3_BUCKET_NAME",
        "S3_ENDPOINT_URL",
        "S3_ACCESS_KEY_ID",
        "S3_ACCESS_SECRET_KEY",
        "S3_REGION_NAME",
    ):
        monkeypatch.delenv(setting, raising=False)
        monkeypatch.delenv(f"FLASK_{setting}", raising=False)

    config = TestConfig()
    config.LOG_DIR = tmp_path / "logs"
    app = create_app(config)

    url = urlsplit(app.container.file_storage().get_url("pages/example.webp"))
    assert url.netloc == "127.0.0.1:9000"
    assert url.path == "/kanwoo-test/pages/example.webp"
