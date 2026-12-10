import inspect
import json
from importlib import import_module
from unittest.mock import Mock

import pytest
from flask import Flask


handler_module = import_module("kanwoo.studio.handlers.update_manga_handler")


@pytest.mark.parametrize("translations", [
    [{"lang": 2, "name": "Second"}, {"lang": 1, "name": "Первое"}],
    [],
])
def test_update_maps_translation_languages_to_dto(monkeypatch, translations):
    service = Mock()
    profile = Mock()
    data = {
        "name": "Manga", "slug": "manga", "year": 2026,
        "privacy_id": 1, "type_id": 1, "status_id": 1, "adult_id": 1,
        "name_translations": translations,
        **{field: {"action": "keep"} for field in (
            "poster", "background", "promo_name", "promo_logo", "promo_background",
        )},
    }
    monkeypatch.setattr(handler_module, "GetStudioMangaSchema", Mock())
    monkeypatch.setattr(handler_module, "respond", Mock())

    with Flask(__name__).test_request_context(method="PATCH", data={"data": json.dumps(data)}):
        inspect.unwrap(handler_module.update_manga_handler)(profile, "manga", studio_service=service)

    service.update_manga.assert_called_once()
    actual_profile, manga, dto = service.update_manga.call_args.args
    assert actual_profile is profile
    assert manga is service.get_manga_by_slug.return_value
    assert [(item.lang_id, item.name) for item in dto.name_translations] == [
        (item["lang"], item["name"]) for item in translations
    ]
