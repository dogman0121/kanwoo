import json
from io import BytesIO

import pytest
from PIL import Image

from kanwoo import db
from kanwoo.profile.models import Profile


@pytest.fixture
def csrf(authorized_client):
    return {"X-CSRF-TOKEN": authorized_client.get_cookie("csrf_access_token").value}


def profile_data(profile_id, **changes):
    return dict({"profile_id": profile_id, "name": "Test", "slug": "test", "about": "", "links": []}, **changes)


def test_edit_profile(authorized_client, csrf, profile_id):
    links = [{"name": "Z", "link": "https://example.com/z"}, {"name": "A", "link": "https://example.com/a"}]
    changes = profile_data(profile_id, name="New", slug="settings", about="Bio", links=links)
    response = authorized_client.put("/v1/profiles/me", data={"data": json.dumps(changes)}, headers=csrf)
    assert response.status_code == 200
    updated = authorized_client.get("/v1/profiles/settings").json["data"]
    assert updated["name"] == "New"
    assert updated["about"] == "Bio"
    assert [{key: item[key] for key in ("name", "link")} for item in updated["links"]] == links
    assert all(item["id"] for item in updated["links"])
    assert updated["cover"] is None

    changes["links"] = links[::-1]
    assert authorized_client.put("/v1/profiles/me", data={"data": json.dumps(changes)}, headers=csrf).status_code == 200
    assert [item["name"] for item in authorized_client.get("/v1/profiles/settings").json["data"]["links"]] == ["A", "Z"]


def test_put_requires_profile_fields(authorized_client, csrf, profile_id):
    body = {"data": json.dumps({"profile_id": profile_id, "name": "Incomplete"})}
    assert authorized_client.patch("/v1/profiles/me", data=body, headers=csrf).status_code == 405
    assert authorized_client.put("/v1/profiles/me", data=body, headers=csrf).status_code == 400


def test_put_allows_existing_long_slug(authorized_client, csrf, profile_id, app):
    slug = "a" * 32 + "-1234"
    with app.app_context():
        db.session.get(Profile, profile_id).slug = slug
        db.session.commit()
    changes = profile_data(profile_id, name="New", slug=slug)
    response = authorized_client.put("/v1/profiles/me", data={"data": json.dumps(changes)}, headers=csrf)
    assert response.status_code == 200
    assert response.json["data"]["slug"] == slug

def test_replace_cover(authorized_client, csrf, profile_id, monkeypatch):
    storage = authorized_client.application.container.profile_container.profile_avatar_service().storage
    saved = []
    monkeypatch.setattr(type(storage), "save", lambda self, file, path: saved.append(file))
    monkeypatch.setattr(type(storage), "get_url", lambda self, path: "/" + path)
    image = BytesIO()
    Image.new("RGB", (900, 200)).save(image, format="PNG")
    image.seek(0)
    response = authorized_client.put("/v1/profiles/me", data={
        "data": json.dumps(profile_data(profile_id, cover="update")),
        "cover": (image, "cover.png"),
    }, headers=csrf)
    assert response.status_code == 200
    assert response.json["data"]["cover"].endswith(".webp")
    assert Image.open(BytesIO(saved[0].bytes)).size == (1800, 400)
    response = authorized_client.put("/v1/profiles/me", data={
        "data": json.dumps(profile_data(profile_id, cover="remove")),
    }, headers=csrf)
    assert response.json["data"]["cover"] is None


@pytest.mark.parametrize("changes", [
    {"name": " "}, {"slug": "me"}, {"slug": "check_slug"}, {"cover": "update"},
    {"links": [{"name": "X", "link": "javascript:alert(1)"}]}, {"owner_id": 1},
])
def test_bad_changes(authorized_client, csrf, profile_id, changes):
    response = authorized_client.put("/v1/profiles/me", headers=csrf, data={
        "data": json.dumps(profile_data(profile_id, **changes)),
    })
    assert response.status_code in (400, 422)


def test_invalid_profile_data_is_rejected(authorized_client, csrf, profile_id):
    response = authorized_client.put("/v1/profiles/me", headers=csrf, data={"data": "{"})
    assert response.status_code == 400
    response = authorized_client.put("/v1/profiles/me", headers=csrf, data={
        "data": json.dumps(profile_data(profile_id, cover="update", name="Changed")),
        "cover": (BytesIO(b"broken"), "cover.jpg"),
    })
    assert response.status_code == 400
    assert authorized_client.get("/v1/profiles/me").json["data"]["name"] != "Changed"


def test_settings_are_private(authorized_client, csrf, profile_id, app):
    path = "/v1/profiles/me/settings/notifications"
    defaults = authorized_client.get(path).json["data"]
    assert defaults["comment_likes"] is True
    response = authorized_client.patch(path, json={"profile_id": profile_id, "comment_likes": False}, headers=csrf)
    assert response.json["data"] == {**defaults, "comment_likes": False}
    assert authorized_client.get(path).json["data"]["comment_likes"] is False
    with app.app_context():
        other = Profile(name="Second", slug="second", owner_id=db.session.get(Profile, profile_id).owner_id)
        db.session.add(other)
        db.session.commit()
        other_id = other.id
    response = authorized_client.put("/v1/profiles/selected", json={"profile_id": other_id}, headers=csrf)
    assert response.status_code == 200
    assert authorized_client.get(path).json["data"] == {**defaults, "profile_id": other_id}
    assert authorized_client.patch(path, json=defaults, headers=csrf).status_code == 409
    assert authorized_client.put("/v1/profiles/me", headers=csrf, data={
        "data": json.dumps(profile_data(profile_id, name="Oops")),
    }).status_code == 409
