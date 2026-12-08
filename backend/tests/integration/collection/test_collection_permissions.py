import pytest
from flask_jwt_extended import create_access_token, get_csrf_token
from sqlalchemy import event

from kanwoo import create_app, db
from kanwoo.collection.models import Collection, CollectionSave
from kanwoo.collection.exceptions import CollectionNotFoundException
from kanwoo.entities import Privacy
from kanwoo.models import Privacy as PrivacyModel
from kanwoo.profile.models import Profile
from kanwoo.profile.entity import AnonymousProfile
from kanwoo.user.models import User
from tests import TestConfig


class CollectionRouteConfig(TestConfig):
    SQLALCHEMY_DATABASE_URI = "sqlite://"
    TESTING = True


@pytest.fixture
def collection_client():
    app = create_app(CollectionRouteConfig())
    with app.app_context():
        @event.listens_for(db.engine, "connect")
        def enable_foreign_keys(connection, _record):
            connection.execute("PRAGMA foreign_keys=ON")

        db.create_all()
        user = User(email="collection-owner@example.com", password="unused")
        other_user = User(email="collection-other@example.com", password="unused")
        db.session.add_all([user, other_user])
        db.session.flush()
        owner = Profile(slug="collection-owner", name="Owner", owner_id=user.id)
        other = Profile(slug="collection-other", name="Other", owner_id=other_user.id)
        db.session.add_all([owner, other])
        db.session.add_all([PrivacyModel(id=p.value, name=p.name) for p in Privacy])
        db.session.flush()
        collections = {
            "owned": Collection(name="Owned", creator_id=owner.id, privacy_id=Privacy.PRIVATE),
            "saved": Collection(name="Saved", creator_id=other.id, privacy_id=Privacy.PUBLIC),
            "hidden": Collection(name="Hidden", creator_id=other.id, privacy_id=Privacy.PRIVATE),
            "linked": Collection(name="Linked", creator_id=other.id, privacy_id=Privacy.BY_LINK),
            "unrelated": Collection(name="Unrelated", creator_id=other.id, privacy_id=Privacy.PUBLIC),
        }
        db.session.add_all(collections.values())
        db.session.flush()
        db.session.add_all([
            CollectionSave(profile_id=owner.id, collection_id=collections[name].id)
            for name in ("owned", "saved", "hidden", "linked")
        ])
        db.session.commit()
        ids = {name: collection.id for name, collection in collections.items()}
        token = create_access_token(identity=user.id)
        headers = {"X-CSRF-TOKEN": get_csrf_token(token)}
        owner_id = owner.id

    with app.test_client() as client:
        client.set_cookie("access_token_cookie", token)
        client.set_cookie("auth_profile", str(owner_id))
        yield app, client, headers, ids

    with app.app_context():
        db.session.remove()
        db.engine.dispose()


@pytest.mark.parametrize("path", [
    "/v1/collections",
    "/v1/profiles/collection-owner/collections?scope=all",
])
def test_list_excludes_inaccessible_and_unrelated_collections(collection_client, path):
    _, client, _, ids = collection_client

    response = client.get(path)

    assert response.status_code == 200, response.json
    returned_ids = [item["id"] for item in response.json["data"]]
    assert sorted(returned_ids) == sorted([ids["owned"], ids["saved"]])


def test_another_profile_list_uses_viewer_permissions(collection_client):
    _, client, _, ids = collection_client

    response = client.get("/v1/profiles/collection-other/collections?scope=all")

    assert response.status_code == 200, response.json
    assert {item["id"] for item in response.json["data"]} == {
        ids["saved"], ids["unrelated"]
    }


def test_missing_and_private_collections_return_404(collection_client):
    _, client, _, ids = collection_client

    for collection_id in (ids["hidden"], max(ids.values()) + 1):
        response = client.get(f"/v1/collections/{collection_id}")
        assert response.status_code == 404, response.json
        assert response.json["error"]["code"] == "collection_not_found"


def test_anonymous_can_read_public_manga_but_not_private(collection_client):
    _, client, _, ids = collection_client
    client.delete_cookie("access_token_cookie")
    client.delete_cookie("auth_profile")

    response = client.get(f"/v1/collections/{ids['saved']}/manga")
    assert response.status_code == 200, response.json
    assert response.json["data"] == []

    response = client.get(f"/v1/collections/{ids['hidden']}/manga")
    assert response.status_code == 404, response.json


@pytest.mark.parametrize("name", ["saved", "hidden", "linked"])
@pytest.mark.parametrize("by_link", [False, True])
def test_link_access_matches_repository_and_policy(collection_client, name, by_link):
    app, _, _, ids = collection_client
    allowed = name == "saved" or (name == "linked" and by_link)

    with app.app_context():
        service = app.container.collection_container.collection_service()
        if allowed:
            collection = service.get_collection_by_id_from_user(
                AnonymousProfile(), ids[name], by_link=by_link
            )
            assert collection.id == ids[name]
        else:
            with pytest.raises(CollectionNotFoundException):
                service.get_collection_by_id_from_user(
                    AnonymousProfile(), ids[name], by_link=by_link
                )


def test_owner_updates_and_deletes_collection(collection_client):
    app, client, headers, ids = collection_client
    collection_id = ids["owned"]

    response = client.put(
        f"/v1/collections/{collection_id}", headers=headers,
        json={"name": "Updated", "description": "Description", "privacy": Privacy.PRIVATE},
    )
    assert response.status_code == 200, response.json
    with app.app_context():
        service = app.container.collection_container.collection_service()
        assert service.get_collection_by_id(collection_id).name == "Updated"

    response = client.delete(f"/v1/collections/{collection_id}", headers=headers)
    assert response.status_code == 200, response.json
    with app.app_context():
        assert db.session.get(Collection, collection_id) is None


def test_non_owner_update_and_delete_are_denied(collection_client):
    app, client, headers, ids = collection_client
    collection_id = ids["saved"]

    response = client.put(
        f"/v1/collections/{collection_id}", headers=headers,
        json={"name": "Denied", "description": "", "privacy": Privacy.PUBLIC},
    )
    assert response.status_code == 403, response.json
    response = client.delete(f"/v1/collections/{collection_id}", headers=headers)
    assert response.status_code == 403, response.json
    with app.app_context():
        assert db.session.get(Collection, collection_id).name == "Saved"
