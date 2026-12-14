from base64 import b64decode
from types import SimpleNamespace

from flask import Flask, jsonify
import pytest

from kanwoo.chapter.models import Chapter, ChapterPage, OptimizedPage, Page
from kanwoo.chapter.schemas import GetChapterSchemaFull, GetPageSchema
from kanwoo.models import FileModel
from kanwoo.translation.models import Translation
from kanwoo.translation.schemas import GetTranslationSchemaFull


@pytest.mark.parametrize("model", [
    Page(uuid="legacy", path="legacy"),
    ChapterPage(file=FileModel(uuid="original", path="original")),
    OptimizedPage(file=FileModel(uuid="optimized", path="optimized"), color_map=None),
])
def test_missing_page_maps_are_serialized_as_null(model):
    assert GetPageSchema(only=("color_map",)).dump(model) == {"color_map": None}


@pytest.mark.parametrize("raw", [b"", b"\x00\xff\xfe\x80", b"RIFF\x00\x01WEBP"])
def test_page_map_is_base64_and_preserves_binary_data(raw):
    page = OptimizedPage(color_map=raw)

    result = GetPageSchema(only=("color_map",)).dump(page)

    assert isinstance(result["color_map"], str)
    assert b64decode(result["color_map"], validate=True) == raw


@pytest.mark.parametrize("ready", [False, True])
def test_chapter_http_response_contains_nullable_or_base64_maps(monkeypatch, ready):
    app = Flask(__name__)
    raw = b"\x00\xff\xfe\x80"
    page = OptimizedPage(
        file=FileModel(uuid="page", path="pages/page"), width=2, height=3, order=0,
        color_map=raw if ready else None,
    )
    source = ChapterPage(
        file=FileModel(uuid="source", path="pages/source"), width=2, height=3, order=0,
        is_orig=True, process_status_id=2, optimized_pages=[page],
    )
    chapter = Chapter(
        id=1, main_color="#ABCDEF", optimization_status_id=2,
        background_color_map=raw if ready else None, chapter_pages=[source], legacy_pages=[],
    )
    monkeypatch.setattr("kanwoo.chapter.schemas.file_storage.get_url", lambda path: f"https://example.test/{path}")

    @app.get("/chapter")
    def get_chapter():
        return jsonify(GetChapterSchemaFull(only=("id", "main_color", "background_color_map", "pages")).dump(chapter))

    response = app.test_client().get("/chapter")

    assert response.status_code == 200
    result = response.json
    assert result["main_color"] == "#ABCDEF"
    assert result["pages"][0]["uuid"] == "page"
    if ready:
        assert b64decode(result["background_color_map"], validate=True) == raw
        assert b64decode(result["pages"][0]["color_map"], validate=True) == raw
    else:
        assert result["background_color_map"] is None
        assert result["pages"][0]["color_map"] is None


def test_main_color_is_returned_as_hex_for_translation_and_chapter():
    for schema, model in (
        (GetTranslationSchemaFull, Translation(main_color="#AABBCC")),
        (GetChapterSchemaFull, Chapter(main_color="#AABBCC")),
    ):
        assert schema(only=("main_color",)).dump(model) == {"main_color": "#AABBCC"}
        assert schema(only=("main_color",)).dump(SimpleNamespace()) == {"main_color": None}
