from typing import Any
from sqlalchemy import ForeignKey, text, DateTime
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.ext.mutable import MutableDict

from datetime import datetime, timezone

from kanwoo.models import BaseModel


class NotificationSettings(BaseModel):
    __tablename__ = "notifications_settings"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    profile_new_subscriptions: Mapped[bool] = mapped_column(default=True)

    translation_new_chapters: Mapped[bool] = mapped_column(default=True)
    translation_new_chapters_telegram: Mapped[bool] = mapped_column(default=True)

    comment_replies: Mapped[bool] = mapped_column(default=True)
    comment_likes: Mapped[bool] = mapped_column(default=True)

    profile_id: Mapped[int] = mapped_column(ForeignKey("profile.id", ondelete="CASCADE"))

    profile: Mapped["Profile"] = relationship()

class NotificationType(BaseModel):
    __tablename__ = "notification_type"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column()


class Notification(BaseModel):
    __tablename__ = "notification"
    
    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    type_id: Mapped[int] = mapped_column(ForeignKey("notification_type.id"))
    recipient_id: Mapped[int] = mapped_column(ForeignKey('profile.id'), nullable=False) # Кому пренадлежит уведомление
    detail: Mapped[dict[str, Any]] = mapped_column(
        MutableDict.as_mutable(JSONB),
        nullable=False,
        server_default=text("'{}'::jsonb"),
    ) 
    created_at: Mapped[datetime] = mapped_column(DateTime, default=lambda: datetime.now(timezone.utc))
    read_at: Mapped[datetime | None] = mapped_column(DateTime, nullable=True)
