from datetime import datetime, timedelta, timezone
from unittest.mock import Mock, patch

import pytest

from kanwoo.containers import AppContainer
from kanwoo.database import DBTransaction
from kanwoo.exceptions import ApiBadRequest
from kanwoo.notification.dto import MangaModeratedNotification, ProfileSubscribedNotification
from kanwoo.notification.entity import NotificationTypeEnum
from kanwoo.notification.services import NotificationService


@pytest.fixture
def service():
    repo = Mock()
    repo.get_settings.return_value = None
    repo.has_recent_subscription.return_value = False
    return NotificationService(repo, Mock(), DBTransaction(Mock()), Mock(), subscription_window_hours=24)


def test_subscription_duplicate_is_skipped_before_writing(service):
    service.notification_repo.has_recent_subscription.return_value = True

    assert service.create(7, ProfileSubscribedNotification(8)) is None

    service.notification_repo.create.assert_not_called()
    service.db_transaction.db_session.flush.assert_not_called()


def test_subscription_uses_configured_window_and_locks_before_checking(service):
    service.subscription_window_hours = 6
    now = datetime(2026, 12, 26, 12, tzinfo=timezone.utc)
    calls = Mock()
    calls.attach_mock(service.notification_repo.lock_recipient, 'lock')
    calls.attach_mock(service.notification_repo.has_recent_subscription, 'exists')
    calls.attach_mock(service.notification_repo.create, 'create')

    with patch('kanwoo.notification.services.datetime') as clock:
        clock.now.return_value = now
        result = service.create(7, ProfileSubscribedNotification(8))

    assert result.recipient_id == 7
    assert result.type_id == NotificationTypeEnum.PROFILE_SUBSCRIBED.value
    assert result.detail == {'subscriber_id': 8}
    assert [call[0] for call in calls.mock_calls] == ['lock', 'exists', 'create']
    service.notification_repo.has_recent_subscription.assert_called_once_with(7, 8, now - timedelta(hours=6))
    service.db_transaction.db_session.commit.assert_called_once()


def test_disabled_subscription_does_not_check_or_create(service):
    service.notification_repo.get_settings.return_value = Mock(profile_new_subscriptions=False)
    assert service.create(7, ProfileSubscribedNotification(8)) is None
    service.notification_repo.lock_recipient.assert_not_called()
    service.notification_repo.has_recent_subscription.assert_not_called()
    service.notification_repo.create.assert_not_called()


def test_other_notification_types_are_not_limited(service):
    first = service.create(7, MangaModeratedNotification(2))
    second = service.create(7, MangaModeratedNotification(2))
    assert first is not second
    assert service.notification_repo.create.call_count == 2
    service.notification_repo.has_recent_subscription.assert_not_called()
    service.notification_repo.lock_recipient.assert_not_called()


@pytest.mark.parametrize('detail', [{}, {'subscriber_id': True}, {'subscriber_id': 0}])
def test_direct_event_requires_subscriber_id(service, detail):
    with pytest.raises(ApiBadRequest):
        service.create_event(7, NotificationTypeEnum.PROFILE_SUBSCRIBED, detail)
    service.notification_repo.create.assert_not_called()
    service.db_transaction.db_session.rollback.assert_called_once()


def test_failed_duplicate_check_rolls_back_without_creating(service):
    service.notification_repo.has_recent_subscription.side_effect = RuntimeError('query failed')
    with pytest.raises(RuntimeError):
        service.create(7, ProfileSubscribedNotification(8))
    service.notification_repo.create.assert_not_called()
    service.db_transaction.db_session.rollback.assert_called_once()


def test_container_injects_notification_config():
    container = AppContainer(db_session=Mock())
    assert container.notification_container.notification_service().subscription_window_hours == 24
    with container.notification_config.SUBSCRIPTION_WINDOW_HOURS.override(3):
        service = container.notification_container.notification_service()
        assert service.subscription_window_hours == 3
    assert container.notification_container.notification_service().subscription_window_hours == 24
