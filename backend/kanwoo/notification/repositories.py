from datetime import datetime, timezone

from sqlalchemy import delete, func, select, update

from kanwoo.models import page_paginate
from kanwoo.repositories import BaseRepository

from .models import Notification


class NotificationRepository(BaseRepository):
    model = Notification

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
