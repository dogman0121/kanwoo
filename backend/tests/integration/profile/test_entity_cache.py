import json
from datetime import datetime
from unittest.mock import patch

import pytest
from flask_jwt_extended import create_access_token, get_csrf_token

from kanwoo import cache, create_app, db
from kanwoo.profile.entities import ProfileAuthEntity, ProfileEntity
from kanwoo.profile.exceptions import ProfileNotFoundException
from kanwoo.profile.models import Profile
from kanwoo.profile.repositories import ProfileRepository
from kanwoo.profile.services import ProfileAuthCachedService, ProfileCachedService
from kanwoo.user.entities import UserEntity
from kanwoo.user.exceptions import UserNotFoundException
from kanwoo.user.models import User
from kanwoo.user.repositories import UserRepository
from kanwoo.user.services import UserCachedService
from tests import TestConfig


@pytest.fixture
def cached_app(monkeypatch, tmp_path):
    values = {}
    monkeypatch.setattr(cache, "init_app", lambda app: None)
    monkeypatch.setattr(cache, "get", lambda key: values.get(key))
    monkeypatch.setattr(cache, "set", lambda key, value, ttl: values.__setitem__(key, value))
    monkeypatch.setattr(cache, "delete", lambda key: values.pop(key, None))

    class Config(TestConfig):
        SQLALCHEMY_DATABASE_URI = "sqlite://"
        SQLALCHEMY_ENGINE_OPTIONS = {"connect_args": {"autocommit": False}}
        TESTING = True
        LOG_DIR = str(tmp_path)

    app = create_app(Config())
    with app.app_context():
        db.create_all()
        db.session.add_all([
            User(id=1, email="reader@example.com", password="old"),
            User(id=2, email="other@example.com", password=None),
        ])
        db.session.flush()
        db.session.add_all([
            Profile(id=1, slug="reader", name="Reader", owner_id=1, role=1),
            Profile(id=2, slug="other", name="Other", owner_id=2, role=1),
        ])
        db.session.commit()
        yield app, values
        db.session.remove()
        db.drop_all()


@pytest.mark.parametrize("kind,entity_type", [
    ("user", UserEntity), ("profile", ProfileEntity), ("profile_auth", ProfileAuthEntity),
])
def test_cache_miss_and_hit_return_same_entity_without_second_query(cached_app, kind, entity_type):
    app, values = cached_app
    services = {
        "user": app.container.user_container.user_cached_service,
        "profile": app.container.profile_container.profile_cached_service,
        "profile_auth": app.container.profile_container.profile_auth_cached_service,
    }
    service = services[kind]()
    with patch.object(cache, "set", wraps=cache.set) as write:
        first = service.get(1)
    assert write.call_args.args[2] == 300
    assert type(first) is entity_type
    assert isinstance(first.created_at, datetime)
    assert json.loads(values[f"{kind}:1"])["id"] == 1
    repo = service.user_repo if kind == "user" else service.profile_repo
    method = {"user": "get_by_id", "profile": "get_profile_by_id", "profile_auth": "system_get_profile_by_id"}[kind]
    with patch.object(repo, method, side_effect=AssertionError("Unexpected database read")):
        second = service.get(1)
    assert second == first
    assert second is not first
    if kind == "profile":
        assert "owner_id" not in values["profile:1"]
        assert "role" not in values["profile:1"]
    if kind == "profile_auth":
        assert second.owner_id == 1
        assert second.role == 1


@pytest.mark.parametrize("factory,error,key", [
    (lambda: UserCachedService(UserRepository(db.session), cache), UserNotFoundException, "user"),
    (lambda: ProfileCachedService(ProfileRepository(db.session), cache), ProfileNotFoundException, "profile"),
    (lambda: ProfileAuthCachedService(ProfileRepository(db.session), cache), ProfileNotFoundException, "profile_auth"),
])
def test_missing_records_are_not_cached(cached_app, factory, error, key):
    _, values = cached_app
    with pytest.raises(error):
        factory().get(999)
    assert f"{key}:999" not in values


@pytest.mark.parametrize("model,repo_class,changes", [
    (User, UserRepository, {"email": "new@example.com", "password": "new"}),
    (Profile, ProfileRepository, {"slug": "new", "name": "New"}),
])
def test_update_by_primary_key_changes_only_selected_record(cached_app, model, repo_class, changes):
    repo = repo_class(db.session)
    updated = repo.update(1, changes)
    assert updated.id == 1
    db.session.commit()
    after = db.session.get(model, 1)
    for key, value in changes.items():
        assert getattr(after, key) == value
    assert getattr(db.session.get(model, 2), next(iter(changes))) != next(iter(changes.values()))
    assert repo.update(999, changes) is None
    db.session.rollback()


def test_middleware_and_profile_edit_preserve_http_contract(cached_app):
    app, values = cached_app
    token = create_access_token(identity=1)
    headers = {"X-CSRF-TOKEN": get_csrf_token(token)}
    with app.test_client() as client:
        client.set_cookie("access_token_cookie", token)
        client.set_cookie("auth_profile", "1")
        first = client.get("/v1/profiles/me")
        assert first.status_code == 200, first.json
        assert first.json["data"]["role"] == 1
        assert "user:1" in values
        assert "profile_auth:1" in values
        public = client.get("/v1/profiles/reader")
        assert public.status_code == 200
        assert "role" not in public.json["data"]
        result = client.put("/v1/profiles/me", headers=headers, data={"data": json.dumps({
            "profile_id": 1, "slug": "renamed", "name": "Renamed", "about": "Bio",
            "links": [{"name": "Site", "link": "https://example.com"}],
        })})
        assert result.status_code == 200, result.json
        assert result.json["data"]["slug"] == "renamed"
        assert result.json["data"]["links"][0]["id"]
        values.clear()  # Simulate cache expiry before reading the updated profile.
        assert client.get("/v1/profiles/reader").status_code == 404
        assert client.get("/v1/profiles/renamed").json["data"]["name"] == "Renamed"
        assert client.get("/v1/profiles/me").json["data"]["slug"] == "renamed"
        assert client.get("/v1/profiles/me").json["data"]["links"] == result.json["data"]["links"]
        client.set_cookie("auth_profile", "2")
        assert client.get("/v1/profiles/me").status_code == 401


@pytest.mark.parametrize("model_name", ["manga", "chapter"])
def test_auth_entity_preserves_admin_access_in_model_and_query(model_name):
    from sqlalchemy import create_engine, select
    from kanwoo.chapter.models import Chapter
    from kanwoo.manga.models import Manga
    from kanwoo.permissions import Role

    model = Manga if model_name == "manga" else Chapter
    actor = ProfileAuthEntity(id=1, name="Admin", slug="admin", role=Role.ADMIN)
    assert model().can_view(actor)
    engine = create_engine("sqlite://")
    with engine.connect() as connection:
        assert connection.scalar(select(model.can_view(actor))) is True
    engine.dispose()


def test_registration_and_password_change_work_with_cached_entities(cached_app, monkeypatch):
    app, values = cached_app
    monkeypatch.setattr(cache, "acquire_lock", lambda *args, **kwargs: True)
    monkeypatch.setattr(cache, "release_lock", lambda key: None)
    email = "registered@example.com"
    otp = app.container.auth_container.otp_service()
    code = otp.generate_code(email, "register")
    with app.test_client() as client:
        response = client.post("/v1/auth/register/confirm", json={
            "email": email, "password": "old-password", "code": code, "name": "Registered",
        })
        assert response.status_code == 200, response.json
        assert response.json["data"][0]["slug"] == "registered"
        assert response.json["metadata"]["created"] is True
        assert client.get("/v1/profiles/me").status_code == 200
        user = app.container.user_container.user_service().get_user_by_email(email)
        assert f"user:{user.id}" in values
        result = client.put("/v1/auth/change-password", json={
            "old_password": "old-password", "new_password": "new-password",
        }, headers={"X-CSRF-TOKEN": client.get_cookie("csrf_access_token").value})
        assert result.status_code == 200, result.json
        assert client.post("/v1/auth/login", json={"email": email, "password": "old-password"}).status_code == 400
        assert client.post("/v1/auth/login", json={"email": email, "password": "new-password"}).status_code == 200


def test_studio_profile_creation_with_avatar_and_edit_use_entities(cached_app, monkeypatch):
    from io import BytesIO
    from urllib.parse import urlsplit
    from PIL import Image
    from kanwoo.permissions import Role

    app, values = cached_app
    db.session.get(Profile, 1).role = Role.ADMIN
    db.session.commit()
    storage = app.container.profile_container.profile_avatar_service().storage
    monkeypatch.setattr(storage, "save", lambda *args: None)
    token = create_access_token(identity=1)
    headers = {"X-CSRF-TOKEN": get_csrf_token(token)}
    upload = BytesIO()
    Image.new("RGB", (200, 200)).save(upload, format="JPEG")
    upload.seek(0)
    with app.test_client() as client:
        client.set_cookie("access_token_cookie", token)
        client.set_cookie("auth_profile", "1")
        response = client.post("/v1/admin/profiles", headers=headers, data={
            "name": "Created", "slug": "created", "avatar": (upload, "avatar.jpg"),
        })
        assert response.status_code == 200, response.json
        assert urlsplit(response.json["data"]["avatar"]).path.endswith(".jpg")
        assert client.get("/v1/studio/profiles/created").status_code == 200
        result = client.put("/v1/studio/profiles/created", headers=headers, data={
            "data": json.dumps({"name": "Changed", "slug": "changed", "about": "Bio",
                                "links": [{"name": "Site", "link": "https://example.com"}],
                                "avatar": {"action": "keep"}}),
        })
        assert result.status_code == 200, result.json
        assert result.json["data"]["slug"] == "changed"
        assert result.json["data"]["links"][0]["id"]
        assert client.get("/v1/studio/profiles/created").status_code == 404
        values.clear()  # Simulate cache expiry before reading the updated profile.
        assert client.get("/v1/profiles/changed").json["data"]["name"] == "Changed"
