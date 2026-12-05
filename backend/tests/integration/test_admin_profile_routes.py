import json

import pytest
from flask_jwt_extended import create_access_token, get_csrf_token

from kanwoo import create_app, db
from kanwoo.permissions import ADMIN_ROLE, USER_ROLE
from kanwoo.profile.models import Profile
from kanwoo.user.models import User
from tests import TestConfig


class ProfileRouteConfig(TestConfig):
    SQLALCHEMY_DATABASE_URI = "sqlite://"
    TESTING = True


@pytest.fixture
def profile_client():
    app = create_app(ProfileRouteConfig())
    with app.app_context():
        db.create_all()
        admin_user = User(email="admin-profile@example.com", password="unused")
        user = User(email="profile@example.com", password="unused")
        db.session.add_all([admin_user, user])
        db.session.flush()
        admin = Profile(slug="admin", name="Admin", owner_id=admin_user.id, role=ADMIN_ROLE)
        target = Profile(slug="target", name="Target", owner_id=user.id, role=USER_ROLE)
        db.session.add_all([admin, target])
        db.session.commit()
        token = create_access_token(identity=admin_user.id)
        headers = {"X-CSRF-TOKEN": get_csrf_token(token)}
        admin_id = admin.id
        user_id, target_id = user.id, target.id

    with app.test_client() as client:
        client.set_cookie("access_token_cookie", token)
        client.set_cookie("auth_profile", str(admin_id))
        yield app, client, headers, user_id, target_id


def test_admin_creates_lists_and_edits_profile(profile_client):
    app, client, headers, _, _ = profile_client
    created = client.post("/v1/admin/profiles", data={"name": "Created", "slug": "created"}, headers=headers)
    assert created.status_code == 200, created.json
    profile = created.json["data"]
    listed = client.get("/v1/admin/profiles?query=Created&page=1&per_page=1")
    assert listed.status_code == 200, listed.json
    assert [item["id"] for item in listed.json["data"]] == [profile["id"]]
    assert listed.json["pagination"]["total_count"] == 1

    updated = client.put(
        "/v1/studio/profiles/created", headers=headers,
        data={"data": json.dumps({"name": "Changed", "slug": "changed", "about": "Description",
                                  "links": [], "avatar": {"action": "keep"}})},
    )
    assert updated.status_code == 200, updated.json
    assert updated.json["data"]["slug"] == "changed"
    with app.app_context():
        saved = db.session.get(Profile, profile["id"])
        assert saved.name == "Changed"
        assert saved.about == "Description"


def test_user_cannot_create_admin_profiles_or_edit_another_profile(profile_client):
    app, client, _, user_id, target_id = profile_client
    with app.app_context():
        token = create_access_token(identity=user_id)
        headers = {"X-CSRF-TOKEN": get_csrf_token(token)}
    client.set_cookie("access_token_cookie", token)
    client.set_cookie("auth_profile", str(target_id))
    denied = client.post("/v1/admin/profiles", data={"name": "Denied", "slug": "denied"}, headers=headers)
    assert denied.status_code == 403, denied.json
    denied = client.put(
        "/v1/studio/profiles/admin", headers=headers,
        data={"data": json.dumps({"name": "Denied", "slug": "denied", "avatar": {"action": "keep"}})},
    )
    assert denied.status_code in (403, 404), denied.json
    with app.app_context():
        assert db.session.query(Profile).filter_by(slug="denied").first() is None
