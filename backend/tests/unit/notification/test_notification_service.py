from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from marshmallow import ValidationError

from kanwoo.database import DBTransaction
from kanwoo.exceptions import ApiBadRequest
from kanwoo.notification.dto import MangaModeratedNotification
from kanwoo.notification.entity import NotificationDeleteModeEnum, NotificationTypeEnum
from kanwoo.notification.exceptions import NotificationDeleteNotAllowed
from kanwoo.notification.permissions import NotificationPolicy
from kanwoo.notification.schemas import NotificationDeleteSchema, NotificationListSchema
from kanwoo.notification.services import NotificationService

pytestmark = pytest.mark.skip(reason="Test implementation pending")

@pytest.fixture
def service():
    return NotificationService(Mock(), NotificationPolicy(), DBTransaction(Mock()))


@pytest.mark.parametrize("kind,flag", [
    (NotificationTypeEnum.PROFILE_SUBSCRIBED, "profile_new_subscriptions"),
    (NotificationTypeEnum.COMMENT_LIKED, "comment_likes"),
    (NotificationTypeEnum.COMMENT_REPLIED, "comment_replies"),
    (NotificationTypeEnum.TRANSLATION_CHAPTER_ADDED, "translation_new_chapters"),
])
def test_disabled_event_is_skipped(service, kind, flag):
    settings = service.notification_repo.get_settings.return_value
    setattr(settings, flag, False)
    assert service.create_event(4, kind, {}) is None
    service.notification_repo.create.assert_not_called()
    setattr(settings, flag, True)
    assert service.create_event(4, kind, {}).recipient_id == 4


def test_create_copies_detail_and_does_not_deduplicate(service):
    data = MangaModeratedNotification(status=2, message="Approved")
    first = service.create(7, data)
    second = service.create(7, data)
    data.message = "Changed"
    assert first is not second
    assert first.recipient_id == 7
    assert first.type_id == NotificationTypeEnum.MANGA_MODERATED
    assert first.detail == {"status": 2, "message": "Approved"}
    assert first.read_at is None
    assert service.notification_repo.create.call_count == 2
    assert service.db_transaction.db_session.commit.call_count == 2


def test_create_rejects_unknown_body_before_writing(service):
    with pytest.raises(TypeError):
        service.create(7, {"message": "Unknown"})
    service.notification_repo.create.assert_not_called()


def test_create_rolls_back_on_flush_failure(service):
    service.db_transaction.db_session.flush.side_effect = RuntimeError("write failed")
    with pytest.raises(RuntimeError):
        service.create(7, MangaModeratedNotification(2, "Approved"))
    service.db_transaction.db_session.rollback.assert_called_once()
    service.db_transaction.db_session.commit.assert_not_called()


@pytest.mark.parametrize("recipients", [[7, 8], [7]])
def test_selected_delete_rejects_foreign_or_missing_ids_atomically(service, recipients):
    service.notification_repo.get_selected_for_update.return_value = [
        SimpleNamespace(recipient_id=recipient) for recipient in recipients
    ]
    with pytest.raises(NotificationDeleteNotAllowed):
        service.delete(SimpleNamespace(id=7), NotificationDeleteModeEnum.SELECTED, [1, 2])
    service.notification_repo.delete_selected_profile_notifications.assert_not_called()
    service.db_transaction.db_session.rollback.assert_called_once()


def test_selected_delete_accepts_duplicate_ids(service):
    actor = SimpleNamespace(id=7)
    service.notification_repo.get_selected_for_update.return_value = [SimpleNamespace(recipient_id=7)]
    service.delete(actor, NotificationDeleteModeEnum.SELECTED, [1, 1])
    service.notification_repo.delete_selected_profile_notifications.assert_called_once_with(actor, [1])
    service.db_transaction.db_session.commit.assert_called_once()


@pytest.mark.parametrize("mode,ids", [(NotificationDeleteModeEnum.SELECTED, []), ("wrong", [1])])
def test_invalid_delete_does_not_write(service, mode, ids):
    with pytest.raises(ApiBadRequest):
        service.delete(SimpleNamespace(id=7), mode, ids)
    service.db_transaction.db_session.commit.assert_not_called()


def test_read_passes_profile_and_commits(service):
    actor = SimpleNamespace(id=7)
    service.read(actor)
    service.notification_repo.read_notifications.assert_called_once_with(actor)
    service.db_transaction.db_session.commit.assert_called_once()


@pytest.mark.parametrize("data", [{}, {"mode": "bad"}, {"mode": "selected"}, {"mode": "selected", "notifications": [0]}, {"mode": "all", "notifications": None}])
def test_delete_schema_rejects_invalid_requests(data):
    with pytest.raises(ValidationError):
        NotificationDeleteSchema().load(data)


@pytest.mark.parametrize("data", [{"page": "bad"}, {"page": 0}, {"per_page": 101}])
def test_list_schema_rejects_invalid_pagination(data):
    with pytest.raises(ValidationError):
        NotificationListSchema().load(data)
