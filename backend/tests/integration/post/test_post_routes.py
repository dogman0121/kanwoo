import base64
import json

import pytest
from flask_jwt_extended import create_access_token, get_csrf_token
from sqlalchemy import event, select, func

from kanwoo import create_app, db
from kanwoo.post.models import Post
from kanwoo.comment.models import PostComment
from kanwoo.profile.models import Profile
from kanwoo.user.models import User
from tests import TestConfig


class PostRouteConfig(TestConfig):
    SQLALCHEMY_DATABASE_URI = "sqlite://"
    TESTING = True


@pytest.fixture
def posts_client():
    app = create_app(PostRouteConfig())
    with app.app_context():
        @event.listens_for(db.engine, "connect")
        def enable_foreign_keys(connection, _record):
            connection.execute("PRAGMA foreign_keys=ON")

        db.create_all()
        user = User(email="posts@example.com", password="unused")
        db.session.add(user)
        db.session.flush()
        author = Profile(slug="author", name="Author", owner_id=user.id, role=1)
        other = Profile(slug="other", name="Other", owner_id=user.id, role=1)
        db.session.add_all([author, other])
        db.session.commit()
        author_id, other_id = author.id, other.id
        token = create_access_token(identity=user.id)
        csrf = get_csrf_token(token)
    with app.test_client() as client:
        client.set_cookie("access_token_cookie", token)
        client.set_cookie("auth_profile", str(author_id))
        yield client, {"X-CSRF-TOKEN": csrf}, author_id, other_id


def publish(client, headers, text="Hello, posts!"):
    response = client.post("/v1/posts", json={"text": text}, headers=headers)
    assert response.status_code == 201, response.json
    return response.json["data"]


def test_create_read_profile_and_idempotent_likes(posts_client):
    client, headers, author_id, other_id = posts_client
    post = publish(client, headers, "  Текст поста 🌿  ")
    assert post["text"] == "Текст поста 🌿"
    assert post["creator"]["id"] == author_id
    assert post["likes_count"] == post["comments_count"] == 0
    path = f'/v1/posts/{post["id"]}'
    for _ in range(2):
        liked = client.put(path + "/likes", headers=headers)
        assert liked.status_code == 200, liked.json
        assert liked.json["data"]["likes_count"] == 1
        assert liked.json["context"] == {"liked": True, "vote": 1, "can_delete": True}
    profile_posts = client.get("/v1/profiles/author/posts").json
    assert [item["id"] for item in profile_posts["data"]] == [post["id"]]
    assert profile_posts["pagination"]["has_more"] is False
    assert profile_posts["context"][0]["liked"] is True
    client.set_cookie("auth_profile", str(other_id))
    other_view = client.get(path).json
    assert other_view["data"]["likes_count"] == 1
    assert other_view["context"]["liked"] is False
    client.set_cookie("auth_profile", str(author_id))
    for _ in range(2):
        unliked = client.delete(path + "/likes", headers=headers)
        assert unliked.json["data"]["likes_count"] == 0
        assert unliked.json["context"]["liked"] is False
    client.delete_cookie("access_token_cookie")
    public = client.get(path)
    assert public.status_code == 200
    assert public.json["context"] == {"liked": False, "vote": None, "can_delete": False}
    assert client.post("/v1/posts", json={"text": "No"}).status_code == 401
    assert client.put(path + "/likes").status_code == 401


@pytest.mark.parametrize("data", [{}, {"text": ""}, {"text": " \n "}, {"text": "x" * 5001}, {"text": None}])
def test_invalid_post_does_not_write(posts_client, data):
    client, headers, *_ = posts_client
    result = client.post("/v1/posts", json=data, headers=headers)
    assert result.status_code == 400, result.json
    assert result.json["error"]["code"] == "bad_request"
    with client.application.app_context():
        assert db.session.scalar(select(func.count()).select_from(Post)) == 0


@pytest.mark.parametrize("length", [1001, 5000])
def test_long_post_is_saved_and_returned(posts_client, length):
    client, headers, *_ = posts_client
    text = "я" * length
    post = publish(client, headers, text)
    assert post["text"] == text
    assert client.get(f'/v1/posts/{post["id"]}').json["data"]["text"] == text


@pytest.mark.parametrize("length, status", [(1000, 200), (1001, 400)])
def test_post_comments_keep_their_own_length_limit(posts_client, length, status):
    client, headers, *_ = posts_client
    post = publish(client, headers, "я" * 5000)
    result = client.post("/v1/comments", json={"post_id": post["id"], "text": "я" * length}, headers=headers)
    assert result.status_code == status, result.json
    expected_count = 1 if status == 200 else 0
    assert client.get(f'/v1/posts/{post["id"]}').json["data"]["comments_count"] == expected_count


def test_votes_switch_clear_and_preserve_legacy_like_endpoints(posts_client):
    client, headers, author_id, other_id = posts_client
    post = publish(client, headers)
    path = f'/v1/posts/{post["id"]}'
    for vote, likes, dislikes, selected in [(1, 1, 0, 1), (1, 0, 0, None), (-1, 0, 1, -1), (-1, 0, 0, None), (1, 1, 0, 1), (-1, 0, 1, -1), (1, 1, 0, 1), (1, 0, 0, None)]:
        result = client.patch(path + "/votes", json={"vote": vote}, headers=headers)
        assert result.status_code == 200, result.json
        assert result.json["data"]["likes_count"] == likes
        assert result.json["data"]["dislikes_count"] == dislikes
        assert result.json["context"]["vote"] == selected
        assert result.json["context"]["liked"] is (selected == 1)

    client.patch(path + "/votes", json={"vote": -1}, headers=headers)
    assert client.delete(path + "/likes", headers=headers).json["context"]["vote"] == -1
    client.set_cookie("auth_profile", str(other_id))
    other = client.patch(path + "/votes", json={"vote": 1}, headers=headers)
    assert other.json["data"]["likes_count"] == other.json["data"]["dislikes_count"] == 1
    assert other.json["context"]["vote"] == 1
    client.set_cookie("auth_profile", str(author_id))
    assert client.get("/v1/profiles/author/posts").json["context"][0]["vote"] == -1
    legacy = client.put(path + "/likes", headers=headers)
    assert legacy.json["context"]["vote"] == 1
    assert legacy.json["data"]["likes_count"] == 2
    assert legacy.json["data"]["dislikes_count"] == 0
    assert client.patch(path + "/votes", json={"vote": -1}).status_code == 401
    client.delete_cookie("access_token_cookie")
    assert client.get(path).json["context"]["vote"] is None
    assert client.patch(path + "/votes", json={"vote": -1}).status_code == 401


@pytest.mark.parametrize("data", [{}, {"vote": 0}, {"vote": 2}, {"vote": -2}, {"vote": None}, {"vote": True}, {"vote": "1"}, {"vote": 0.5}])
def test_invalid_vote_does_not_change_existing_vote(posts_client, data):
    client, headers, *_ = posts_client
    post = publish(client, headers)
    path = f'/v1/posts/{post["id"]}'
    client.put(path + "/likes", headers=headers)
    result = client.patch(path + "/votes", json=data, headers=headers)
    assert result.status_code == 400, result.json
    assert client.get(path).json["context"]["vote"] == 1


def test_votes_reject_missing_and_deleted_posts(posts_client):
    client, headers, *_ = posts_client
    assert client.patch("/v1/posts/999/votes", json={"vote": 1}, headers=headers).status_code == 404
    post = publish(client, headers)
    path = f'/v1/posts/{post["id"]}'
    client.delete(path, headers=headers)
    assert client.patch(path + "/votes", json={"vote": -1}, headers=headers).status_code == 404


def test_cursor_pagination_excludes_other_authors_and_deleted_posts(posts_client):
    client, headers, author_id, other_id = posts_client
    posts = [publish(client, headers, str(n)) for n in range(4)]
    deleted_id = posts[2]["id"]
    assert client.delete(f"/v1/posts/{deleted_id}", headers=headers).status_code == 200
    client.set_cookie("auth_profile", str(other_id))
    publish(client, headers, "Other author")
    first = client.get("/v1/profiles/author/posts?limit=2").json
    assert [p["id"] for p in first["data"]] == [posts[3]["id"], posts[1]["id"]]
    assert first["pagination"]["has_more"] is True
    cursor = base64.b64encode(json.dumps(first["pagination"]["cursor"]).encode()).decode()
    second = client.get("/v1/profiles/author/posts", query_string={"cursor": cursor, "limit": 2}).json
    assert [p["id"] for p in second["data"]] == [posts[0]["id"]]
    assert second["pagination"]["has_more"] is False
    assert client.get(f"/v1/posts/{deleted_id}").status_code == 404


def test_permissions_csrf_and_comment_integration(posts_client):
    client, headers, author_id, other_id = posts_client
    post = publish(client, headers)
    path = f'/v1/posts/{post["id"]}'
    assert client.delete(path).status_code == 401
    client.set_cookie("auth_profile", str(other_id))
    assert client.delete(path, headers=headers).status_code == 403
    # A reply to one's own comment avoids involving unrelated notification settings.
    created = client.post("/v1/comments", json={"post_id": post["id"], "text": "Comment"}, headers=headers)
    assert created.status_code == 200, created.json
    comment_id = created.json["data"]["id"]
    reply = client.post(f"/v1/comments/{comment_id}/replies", json={"text": "Reply"}, headers=headers)
    assert reply.status_code == 200, reply.json
    reply_id = reply.json["data"]["id"]
    assert client.get(path).json["data"]["comments_count"] == 2
    listed = client.get(f'/v1/comments?post_id={post["id"]}')
    assert listed.status_code == 200, listed.json
    assert [c["id"] for c in listed.json["data"]] == [comment_id]
    assert listed.json["data"][0]["replies_count"] == 1
    assert client.get(f'/v1/comments/preview?post_id={post["id"]}').json["metadata"]["total_count"] == 2
    vote = client.patch(f"/v1/comments/{comment_id}/votes", json={"vote": 1}, headers=headers)
    assert vote.status_code == 200, vote.json
    assert client.get(f'/v1/comments?post_id={post["id"]}').json["context"][0]["viewer"]["vote"] == 1
    client.set_cookie("auth_profile", str(author_id))
    assert client.delete(path, headers=headers).status_code == 200
    assert client.get(f'/v1/comments?post_id={post["id"]}').status_code == 404
    assert client.post("/v1/comments", json={"post_id": post["id"], "text": "No"}, headers=headers).status_code == 404
    for hidden_id in [comment_id, reply_id]:
        assert client.get(f"/v1/comments/{hidden_id}").status_code == 404
        assert client.post(f"/v1/comments/{hidden_id}/replies", json={"text": "No"}, headers=headers).status_code == 404
        assert client.patch(f"/v1/comments/{hidden_id}/votes", json={"vote": 1}, headers=headers).status_code == 404
    with client.application.app_context():
        assert db.session.scalar(select(func.count()).select_from(PostComment)) == 2
        from kanwoo.comment.repositories import CommentRepository
        assert CommentRepository(db.session).get_comments_by_ids([comment_id, reply_id]) == []


@pytest.mark.parametrize("limit", ["0", "-1", "51", "invalid"])
def test_invalid_limit_is_rejected(posts_client, limit):
    client, *_ = posts_client
    assert client.get("/v1/posts", query_string={"limit": limit}).status_code == 400


@pytest.mark.parametrize("cursor", ["not-base64", "W10=", "e30=", "eyJpZCI6MH0="])
def test_invalid_cursor_is_rejected(posts_client, cursor):
    client, *_ = posts_client
    assert client.get("/v1/posts", query_string={"cursor": cursor}).status_code == 400
    assert client.get("/v1/profiles/author/posts", query_string={"cursor": cursor}).status_code == 400


def test_post_errors_and_comment_deletion(posts_client):
    client, headers, _, other_id = posts_client
    missing = client.get('/v1/posts/999')
    assert missing.status_code == 404
    assert missing.json['error']['code'] == 'post_not_found'
    post = publish(client, headers)
    path = f'/v1/posts/{post["id"]}'
    comment = client.post('/v1/comments', json={'post_id': post['id'], 'text': 'Delete me'}, headers=headers)
    comment_id = comment.json['data']['id']
    assert client.delete(f'/v1/comments/{comment_id}', headers=headers).status_code == 200
    assert client.get(path).json['data']['comments_count'] == 0
    client.set_cookie('auth_profile', str(other_id))
    forbidden = client.delete(path, headers=headers)
    assert forbidden.status_code == 403
    assert forbidden.json['error']['code'] == 'post_action_not_allowed'


def test_ambiguous_comment_target_is_rejected(posts_client):
    client, headers, *_ = posts_client
    post = publish(client, headers)
    response = client.post('/v1/comments', json={'post_id': post['id'], 'manga_id': 'other', 'text': 'No'}, headers=headers)
    assert response.status_code == 400
    assert client.get(f'/v1/posts/{post["id"]}').json['data']['comments_count'] == 0


def test_plain_orm_read_includes_post_counters(posts_client):
    client, headers, *_ = posts_client
    post = publish(client, headers)
    assert client.put(f'/v1/posts/{post["id"]}/likes', headers=headers).status_code == 200
    assert client.post('/v1/comments', json={'post_id': post['id'], 'text': 'Comment'}, headers=headers).status_code == 200
    with client.application.app_context():
        stored = db.session.get(Post, post['id'])
        assert stored.likes_count == 1
        assert stored.comments_count == 1
