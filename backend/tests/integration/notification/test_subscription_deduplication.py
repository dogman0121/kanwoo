from datetime import datetime, timedelta, timezone
from unittest.mock import Mock

import pytest
from sqlalchemy import create_engine, func, select
from sqlalchemy.orm import Session

from kanwoo.database import DBTransaction
from kanwoo.notification.dto import ProfileSubscribedNotification
from kanwoo.notification.entity import NotificationTypeEnum
from kanwoo.notification.models import Notification
from kanwoo.notification.repositories import NotificationRepository
from kanwoo.notification.services import NotificationService


@pytest.fixture
def service():
    engine = create_engine('sqlite://')
    with engine.begin() as connection:
        connection.exec_driver_sql('CREATE TABLE profile (id INTEGER PRIMARY KEY)')
        connection.exec_driver_sql('INSERT INTO profile (id) VALUES (7), (9)')
        connection.exec_driver_sql('''
            CREATE TABLE notification (
                id INTEGER PRIMARY KEY, recipient_id INTEGER NOT NULL,
                type_id INTEGER NOT NULL, detail JSON NOT NULL,
                created_at DATETIME NOT NULL, read_at DATETIME
            )
        ''')
    with Session(engine, expire_on_commit=False) as session:
        repo = NotificationRepository(session)
        # Preferences are covered separately; this fixture tests check + insert together.
        repo.get_settings = Mock(return_value=None)
        yield NotificationService(repo, Mock(), DBTransaction(session), Mock(), subscription_window_hours=24)
    engine.dispose()


def test_one_hundred_subscriptions_create_one_notification(service):
    for _ in range(100):
        service.create(7, ProfileSubscribedNotification(8))
    session = service.notification_repo.db_session
    assert session.scalar(select(func.count(Notification.id))) == 1


def test_other_subscribers_and_recipients_are_independent(service):
    assert service.create(7, ProfileSubscribedNotification(8)) is not None
    assert service.create(7, ProfileSubscribedNotification(10)) is not None
    assert service.create(9, ProfileSubscribedNotification(8)) is not None


def test_read_notification_still_blocks_duplicate(service):
    notification = service.create(7, ProfileSubscribedNotification(8))
    notification.read_at = datetime.now(timezone.utc)
    service.notification_repo.db_session.commit()
    assert service.create(7, ProfileSubscribedNotification(8)) is None


def test_expired_notification_does_not_block_new_subscription(service):
    notification = service.create(7, ProfileSubscribedNotification(8))
    notification.created_at = datetime.now(timezone.utc) - timedelta(hours=25)
    service.notification_repo.db_session.commit()
    assert service.create(7, ProfileSubscribedNotification(8)) is not None


def test_other_type_does_not_block_subscription(service):
    session = service.notification_repo.db_session
    session.add(Notification(
        recipient_id=7, type_id=NotificationTypeEnum.COMMENT_LIKED.value,
        detail={'subscriber_id': 8}, read_at=None,
    ))
    session.commit()
    assert service.create(7, ProfileSubscribedNotification(8)) is not None


def test_exact_window_boundary_is_allowed(service):
    notification = service.create(7, ProfileSubscribedNotification(8))
    since = notification.created_at
    repo = service.notification_repo
    assert not repo.has_recent_subscription(7, 8, since)
    assert repo.has_recent_subscription(7, 8, since - timedelta(microseconds=1))
