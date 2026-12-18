from types import SimpleNamespace
from unittest.mock import Mock

from dependency_injector import providers
import pytest

from kanwoo.chapter.services.chapter_public import ChapterPublicService


def test_chapter_info_and_media_use_separate_responses(app, container, anonymous_client, monkeypatch):
    chapter = SimpleNamespace(
        id=1, main_color="#ABCDEF", background_color_map=None,
        pages=[SimpleNamespace(uuid="page", path="pages/page", width=2, height=3, color_map=None)],
    )
    service = Mock()
    service.get_chapter_by_id.return_value = chapter
    context = Mock()
    context.get.return_value = {}
    monkeypatch.setattr("kanwoo.chapter.schemas.file_storage.get_url", lambda path: f"https://example.test/{path}")

    with (
        container.chapter_container.chapter_public_service.override(providers.Object(service)),
        container.chapter_container.chapter_context_service.override(providers.Object(context)),
    ):
        info = anonymous_client.get("/v1/chapters/1")
        media = anonymous_client.get("/v1/chapters/1/media")

    assert info.status_code == media.status_code == 200
    assert info.json["data"]["id"] == 1
    assert "pages" not in info.json["data"]
    assert "background_color_map" not in info.json["data"]
    assert set(media.json["data"]) == {"pages", "background_color_map"}
    assert media.json["data"]["pages"][0]["uuid"] == "page"
    assert media.json["data"]["background_color_map"] is None


@pytest.mark.parametrize("path", ["/v1/chapters/999", "/v1/chapters/999/media"])
def test_unavailable_chapter_is_not_exposed(app, container, anonymous_client, path):
    repository = Mock()
    repository.get_chapter_by_id.return_value = None
    service = ChapterPublicService(repository)
    with container.chapter_container.chapter_public_service.override(providers.Object(service)):
        response = anonymous_client.get(path)

    assert response.status_code == 404
    repository.get_chapter_by_id.assert_called_once()
    call = repository.get_chapter_by_id.call_args
    assert call.args == (999,)
    assert call.kwargs["public"] is True
