from types import SimpleNamespace
from unittest.mock import Mock

import pytest

from kanwoo import db
from kanwoo.collection.entities import CollectionScope
from kanwoo.profile.models import Profile


def test_list_and_read_current_profile(authorized_client, profile_id):
    response = authorized_client.get('/v1/profiles')
    assert response.status_code == 200
    assert [profile['id'] for profile in response.json['data']] == [profile_id]

    response = authorized_client.get('/v1/profiles/me')
    assert response.status_code == 200
    assert response.json['data']['id'] == profile_id


def test_create_profile(authorized_client, app, user_id):
    response = authorized_client.post('/v1/profiles', data={
        'name': 'New profile', 'slug': 'new-profile',
    }, headers={'X-CSRF-TOKEN': authorized_client.get_cookie('csrf_access_token').value})

    assert response.status_code == 200
    assert response.json['data']['slug'] == 'new-profile'
    with app.app_context():
        profile = db.session.get(Profile, response.json['data']['id'])
        assert profile.owner_id == user_id


def test_select_owned_profile(authorized_client, profile_id):
    response = authorized_client.put('/v1/profiles/selected', json={'profile_id': profile_id},
        headers={'X-CSRF-TOKEN': authorized_client.get_cookie('csrf_access_token').value})

    assert response.status_code == 200
    assert response.json['data'] == {'success': True}
    assert f'auth_profile={profile_id};' in response.headers['Set-Cookie']


@pytest.mark.parametrize('missing', [False, True])
def test_cannot_select_unavailable_profile(authorized_client, app, user_id, missing):
    with app.app_context():
        profile = Profile(name='Other', slug='other', owner_id=None, creator_id=user_id)
        db.session.add(profile)
        db.session.commit()
        profile_id = profile.id

    response = authorized_client.put('/v1/profiles/selected',
        json={'profile_id': profile_id + 1000 if missing else profile_id},
        headers={'X-CSRF-TOKEN': authorized_client.get_cookie('csrf_access_token').value})

    assert response.status_code == (404 if missing else 403)
    assert 'Set-Cookie' not in response.headers


@pytest.mark.parametrize('slug,available', [('test', False), ('unused', True)])
def test_check_slug(anonymous_client, profile_id, slug, available):
    response = anonymous_client.get('/v1/profiles/check_slug', query_string={'slug': slug})

    assert response.status_code == 200
    assert response.json['data'] == {'available': available}


def test_selected_is_still_a_public_slug(authorized_client, app):
    with app.app_context():
        db.session.add(Profile(name="Public", slug="selected"))
        db.session.commit()
    response = authorized_client.get("/v1/profiles/selected")
    assert response.status_code == 200
    assert response.json["data"]["name"] == "Public"


def test_selection_rejects_legacy_contract(authorized_client, profile_id):
    headers = {"X-CSRF-TOKEN": authorized_client.get_cookie("csrf_access_token").value}
    old = authorized_client.put("/v1/profiles/me", json={"profile": profile_id}, headers=headers)
    assert old.status_code == 400
    invalid = authorized_client.put("/v1/profiles/selected", json={"profile": profile_id}, headers=headers)
    assert invalid.status_code == 400
    assert "Set-Cookie" not in invalid.headers


def test_get_profile_and_permissions(authorized_client, profile_id):
    response = authorized_client.get('/v1/profiles/test')
    assert response.status_code == 200
    assert response.json['data']['id'] == profile_id

    response = authorized_client.get('/v1/profiles/test/permissions')
    assert response.status_code == 200
    assert response.json['data'] == {'edit': True}


@pytest.mark.parametrize('path', ['', '/collections'])
def test_profile_required_for_private_routes(anonymous_client, path):
    assert anonymous_client.get(f'/v1/profiles/test{path}').status_code == 401


def test_missing_profile(authorized_client):
    assert authorized_client.get('/v1/profiles/missing').status_code == 404


def test_profile_posts_use_post_service(anonymous_client, container, profile_id):
    service = Mock()
    service.user_get_profile_posts.return_value = ([SimpleNamespace(id=5, text='Post')], 1, None)

    with container.post_container.post_service.override(service):
        response = anonymous_client.get('/v1/profiles/test/posts?limit=3')

    assert response.status_code == 200
    assert response.json['data'] == [{'id': 5, 'text': 'Post'}]
    profile, actor, cursor, limit = service.user_get_profile_posts.call_args.args
    assert profile.id == profile_id
    assert actor.id is None
    assert cursor is None
    assert limit == 3


@pytest.mark.parametrize('scope,expected', [('all', CollectionScope.ALL), ('creator', CollectionScope.CREATOR)])
def test_profile_collections_preserve_scope(authorized_client, container, profile_id, scope, expected):
    service = Mock()
    service.get.return_value = []

    with container.collection_container.profile_collection_service.override(service):
        response = authorized_client.get(f'/v1/profiles/test/collections?scope={scope}')

    assert response.status_code == 200
    assert response.json['data'] == []
    actor, profile = service.get.call_args.args
    assert actor.id == profile_id
    assert profile.id == profile_id
    assert service.get.call_args.kwargs == {'scope': expected}
