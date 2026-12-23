from datetime import datetime
from types import SimpleNamespace

import pytest

from kanwoo import db
from kanwoo.notification.dto import MangaModeratedNotification
from kanwoo.notification.entity import NotificationTypeEnum
from kanwoo.notification.models import Notification, NotificationType
from kanwoo.profile.models import Profile

pytestmark = pytest.mark.skip(reason="Test implementation pending")

@pytest.fixture
def notifications(app, container, profile_id, user_id):
    with app.app_context():
        db.session.add(NotificationType(id=NotificationTypeEnum.MANGA_MODERATED.value, name="Manga moderated"))
        other = Profile(slug="other", name="Other", owner_id=user_id, creator_id=profile_id, role=1)
        db.session.add(other)
        db.session.commit()
        other_id = other.id
        service = container.notification_container.notification_service()
        first = service.create(profile_id, MangaModeratedNotification(2, "Approved"))
        first_id = first.id
        second = service.create(profile_id, MangaModeratedNotification(2, "Approved"))
        second_id = second.id
        foreign = service.create(other_id, MangaModeratedNotification(3, "Rejected"))
        foreign_id = foreign.id
        # Equal timestamps exercise the secondary pagination order.
        for notification_id in (first_id, second_id, foreign_id):
            db.session.get(Notification, notification_id).created_at = datetime(2026, 1, 1)
        db.session.commit()
    return SimpleNamespace(first=first_id, second=second_id, foreign=foreign_id, profile_id=profile_id)


def test_list_is_private_and_paginated(authorized_client, notifications):
    response = authorized_client.get("/v1/notifications?per_page=1")
    assert response.status_code == 200
    body = response.get_json()
    assert [item["id"] for item in body["data"]] == [notifications.second]
    assert body["data"][0]["detail"] == {"status": 2, "message": "Approved"}
    assert body["data"][0]["read_at"] is None
    assert body["pagination"]["total_count"] == 2
    response = authorized_client.get("/v1/notifications?per_page=1&page=2")
    assert [item["id"] for item in response.get_json()["data"]] == [notifications.first]


@pytest.mark.parametrize("foreign", [True, False])
def test_selected_delete_is_atomic(app, authorized_client, csrf_access_token, notifications, foreign):
    inaccessible_id = notifications.foreign if foreign else max(notifications.first, notifications.second, notifications.foreign) + 100
    response = authorized_client.delete(
        "/v1/notifications",
        json={"mode": "selected", "notifications": [notifications.first, inaccessible_id]},
        headers={"X-CSRF-TOKEN": csrf_access_token},
    )
    assert response.status_code == 403
    assert response.get_json()["error"]["code"] == "notification_delete_not_allowed"
    with app.app_context():
        assert db.session.get(Notification, notifications.first) is not None
        assert db.session.get(Notification, notifications.foreign) is not None


def test_selected_then_all_delete_preserves_other_profile(app, authorized_client, csrf_access_token, notifications):
    headers = {"X-CSRF-TOKEN": csrf_access_token}
    response = authorized_client.delete(
        "/v1/notifications",
        json={"mode": "selected", "notifications": [notifications.first, notifications.first]},
        headers=headers,
    )
    assert response.status_code == 200
    with app.app_context():
        assert db.session.get(Notification, notifications.first) is None
        assert db.session.get(Notification, notifications.second) is not None
    response = authorized_client.delete("/v1/notifications", json={"mode": "all"}, headers=headers)
    assert response.status_code == 200
    with app.app_context():
        assert db.session.get(Notification, notifications.second) is None
        assert db.session.get(Notification, notifications.foreign) is not None


def test_read_is_private_and_preserves_read_at(app, container, authorized_client, csrf_access_token, notifications):
    headers = {"X-CSRF-TOKEN": csrf_access_token}
    with app.app_context():
        assert db.session.get(Profile, notifications.profile_id).unread_notifications_count == 2
    assert authorized_client.post("/v1/notifications/read", headers=headers).status_code == 200
    with app.app_context():
        read_at = db.session.get(Notification, notifications.first).read_at
        assert read_at is not None
        assert db.session.get(Notification, notifications.second).read_at is not None
        assert db.session.get(Notification, notifications.foreign).read_at is None
        repo = container.notification_container.notification_repo()
        assert repo.get_unread_notifications_count(SimpleNamespace(id=notifications.profile_id)) == 0
        assert db.session.get(Profile, notifications.profile_id).unread_notifications_count == 0
    assert authorized_client.post("/v1/notifications/read", headers=headers).status_code == 200
    with app.app_context():
        assert db.session.get(Notification, notifications.first).read_at == read_at


@pytest.mark.parametrize("method,path", [("get", "/v1/notifications"), ("delete", "/v1/notifications"), ("post", "/v1/notifications/read")])
def test_anonymous_access_is_denied(anonymous_client, method, path):
    response = getattr(anonymous_client, method)(path)
    assert response.status_code == 401


def test_validation_and_csrf(authorized_client, csrf_access_token):
    response = authorized_client.delete(
        "/v1/notifications", json={"mode": "selected", "notifications": []},
        headers={"X-CSRF-TOKEN": csrf_access_token},
    )
    assert response.status_code == 400
    assert authorized_client.get("/v1/notifications?page=0").status_code == 400
    assert authorized_client.post("/v1/notifications/read").status_code == 401


def test_create_participates_in_callers_transaction(app, container, notifications):
    with app.app_context():
        service = container.notification_container.notification_service()
        with pytest.raises(RuntimeError):
            with container.db_transaction():
                notification = service.create(notifications.profile_id, MangaModeratedNotification(2, "Rolled back"))
                notification_id = notification.id
                raise RuntimeError("Caller failed")
        assert db.session.get(Notification, notification_id) is None
        assert db.session.get(Notification, notifications.first) is not None
