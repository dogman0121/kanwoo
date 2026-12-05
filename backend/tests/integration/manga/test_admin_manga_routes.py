import json

import pytest
from flask_jwt_extended import create_access_token, get_csrf_token
from sqlalchemy import event

from kanwoo import create_app, db
from kanwoo.manga.models import Adult, Status, Type
from kanwoo.models import Language, Privacy
from kanwoo.moderation.models import ModerationStatusType
from kanwoo.permissions import MODERATOR_ROLE, USER_ROLE
from kanwoo.profile.models import Profile
from kanwoo.user.models import User

from tests import TestConfig


class MangaRouteConfig(TestConfig):
    SQLALCHEMY_DATABASE_URI = "sqlite://"
    TESTING = True


@pytest.fixture
def manga_client():
    app = create_app(MangaRouteConfig())
    with app.app_context():
        @event.listens_for(db.engine, "connect")
        def enable_foreign_keys(connection, _record):
            connection.execute("PRAGMA foreign_keys=ON")

        db.create_all()
        user = User(email="manga@example.com", password="unused")
        db.session.add(user)
        db.session.flush()
        moderator = Profile(slug="moderator", name="Moderator", owner_id=user.id, role=MODERATOR_ROLE)
        author = Profile(slug="author", name="Author", owner_id=user.id, role=USER_ROLE)
        db.session.add_all([
            moderator, author,
            Type(id=1, name="Manga"), Status(id=1, name="Ongoing"),
            Adult(id=1, name="All ages"), Privacy(id=1, name="Private"),
            Language(id=1, name="English"), Language(id=2, name="Japanese"),
            ModerationStatusType(id=3, name="Waiting"),
        ])
        db.session.commit()
        moderator_id, author_id = moderator.id, author.id
        token = create_access_token(identity=user.id)
        csrf = get_csrf_token(token)

    with app.test_client() as client:
        client.set_cookie("access_token_cookie", token)
        client.set_cookie("auth_profile", str(moderator_id))
        yield client, {"X-CSRF-TOKEN": csrf}, author_id


def test_admin_can_create_list_and_update_manga(manga_client):
    client, headers, author_id = manga_client
    names = [{"lang": 1, "name": "First"}, {"lang": 2, "name": "Second"}]
    form = {
        "name": "Manga",
        "slug": "original",
        "privacy": "1",
        "author": str(author_id),
        "name_translations": json.dumps(names),
    }
    created = client.post("/v1/admin/manga", data=form, headers=headers)
    assert created.status_code == 200, created.json
    manga = created.json["data"]
    assert manga["author"]["id"] == author_id
    assert [item["name"] for item in manga["name_translations"]] == ["First", "Second"]

    listed = client.get("/v1/admin/manga?query=Manga&status=3&page=1")
    assert listed.status_code == 200, listed.json
    assert [item["id"] for item in listed.json["data"]] == [manga["id"]]

    updated = client.put(
        "/v1/admin/manga/original",
        data={**form, "slug": "renamed", "author": "", "name_translations": json.dumps(names[::-1])},
        headers=headers,
    )
    assert updated.status_code == 200, updated.json
    assert updated.json["data"]["author"] is None
    assert [item["name"] for item in updated.json["data"]["name_translations"]] == ["Second", "First"]
    assert client.get("/v1/admin/manga/original").status_code == 404
    assert client.get("/v1/admin/manga/renamed").json["data"]["id"] == manga["id"]


def test_admin_can_create_manga_with_only_a_name(manga_client):
    client, headers, _ = manga_client

    created = client.post("/v1/admin/manga", data={"name": "  🐈  "}, headers=headers)

    assert created.status_code == 200, created.json
    manga = created.json["data"]
    assert manga["name"] == "🐈"
    assert manga["slug"] == "manga"
    assert manga["privacy"]["id"] == 1
    assert manga["year"] is None


@pytest.mark.parametrize("name", ["", "  "])
def test_cannot_create_manga_with_a_blank_name(manga_client, name):
    client, headers, author_id = manga_client
    admin = client.post("/v1/admin/manga", data={"name": name}, headers=headers)
    assert admin.status_code == 400
    assert "name" in admin.json["error"]["detail"]

    client.set_cookie("auth_profile", str(author_id))
    studio = client.post(
        "/v1/studio/profiles/author/manga",
        data={"data": json.dumps({"name": name})},
        headers=headers,
    )
    assert studio.status_code == 400
    assert "name" in studio.json["error"]["detail"]


def test_studio_can_create_manga_as_author_but_cannot_write_to_admin(manga_client):
    client, headers, author_id = manga_client
    client.set_cookie("auth_profile", str(author_id))

    denied = client.post("/v1/admin/manga", headers=headers)
    assert denied.status_code == 403
    assert client.put("/v1/admin/manga/anything", headers=headers).status_code == 403

    created = client.post(
        "/v1/studio/profiles/author/manga",
        data={"data": json.dumps({"name": "Studio manga"})},
        headers=headers,
    )
    assert created.status_code == 200, created.json
    assert created.json["data"]["privacy"]["id"] == 1
    assert created.json["data"]["type"] is None
    slug = created.json["data"]["slug"]
    assert client.get(f"/v1/studio/manga/{slug}").status_code == 200

    update = client.put(
        f"/v1/studio/manga/{slug}",
        data={"data": json.dumps({
            "name": "Updated by Studio",
            "slug": slug,
            "type_id": 1,
            "status_id": 1,
            "adult_id": 1,
            "privacy_id": 1,
            "year": 2026,
            **dict.fromkeys(("poster", "background", "promo_name", "promo_logo", "promo_background"), {"action": "keep"}),
        })},
        headers=headers,
    )
    assert update.status_code == 200, update.json
    assert update.json["data"]["name"] == "Updated by Studio"

    deleted = client.delete(f"/v1/manga/{slug}", headers=headers)
    assert deleted.status_code == 200, deleted.json
    assert client.get(f"/v1/studio/manga/{slug}").status_code == 404
