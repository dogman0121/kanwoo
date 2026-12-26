from datetime import datetime, timezone

from sqlalchemy import delete, func, select, update

from kanwoo.models import page_paginate
from kanwoo.repositories import BaseRepository

from kanwoo.profile.models import Profile
from .models import Notification, NotificationSettings
from .entity import NotificationTypeEnum


class NotificationRepository(BaseRepository):
    model = Notification

    def lock_recipient(self, recipient_id: int):
        self.db_session.scalar(
            select(Profile.id).where(Profile.id == recipient_id).with_for_update()
        )

    def has_recent_subscription(self, recipient_id: int, subscriber_id: int, since: datetime) -> bool:
        query = select(Notification.id).where(
            Notification.recipient_id == recipient_id,
            Notification.type_id == NotificationTypeEnum.PROFILE_SUBSCRIBED.value,
            Notification.detail['subscriber_id'].as_integer() == subscriber_id,
            Notification.created_at > since,
        )
        return self.db_session.scalar(select(query.exists()))

    def get_settings(self, profile_id, *, lock=False):
        if lock:
            # Serialize first writes even when the profile has no settings yet.
            self.db_session.scalar(select(Profile.id).where(Profile.id == profile_id).with_for_update())
        return self.db_session.scalar(
            select(NotificationSettings).where(NotificationSettings.profile_id == profile_id)
            .order_by(NotificationSettings.id.desc()).limit(1)
        )

    def add_settings(self, profile_id):
        settings = NotificationSettings(profile_id=profile_id)
        self.db_session.add(settings)
        return settings

    def get_profile_notifications(self, profile, page, per_page):
        query = (
            select(Notification)
            .where(Notification.recipient_id == profile.id)
            .order_by(Notification.created_at.desc(), Notification.id.desc())
        )
        return page_paginate(self.db_session, query, page, per_page)

    def get_selected_for_update(self, notification_ids):
        return self.db_session.scalars(
            select(Notification)
            .where(Notification.id.in_(notification_ids))
            .order_by(Notification.id)
            .with_for_update()
        ).all()

    def delete_all_profile_notifications(self, profile):
        self.db_session.execute(
            delete(Notification).where(Notification.recipient_id == profile.id)
        )

    def delete_selected_profile_notifications(self, profile, notifications_ids):
        self.db_session.execute(
            delete(Notification).where(
                Notification.recipient_id == profile.id,
                Notification.id.in_(notifications_ids),
            )
        )

    def read_notifications(self, profile):
        self.db_session.execute(
            update(Notification)
            .where(Notification.recipient_id == profile.id, Notification.read_at.is_(None))
            .values(read_at=datetime.now(timezone.utc))
        )

    def get_unread_notifications_count(self, profile):
        return self.db_session.scalar(
            select(func.count(Notification.id)).where(
                Notification.recipient_id == profile.id,
                Notification.read_at.is_(None),
            )
        )
