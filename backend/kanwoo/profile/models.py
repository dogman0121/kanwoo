from typing import List
from sqlalchemy import ForeignKey, String
from sqlalchemy.orm import Mapped, mapped_column, relationship
from sqlalchemy.ext.hybrid import hybrid_property
from datetime import datetime, timezone

from kanwoo.models import BaseModel, StoredMediaMixin



class ProfileCover(StoredMediaMixin, BaseModel):
    __tablename__ = "profile_cover"


class ProfileAvatar(StoredMediaMixin, BaseModel):
    __tablename__ = 'profile_avatar'

    
class ProfilePermission(BaseModel):
    __tablename__ = 'profile_permission'

    user_id: Mapped[int] = mapped_column(ForeignKey("user.id"), primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profile.id"), primary_key=True)
    rule: Mapped[int] = mapped_column(String, primary_key=True)

class ProfileLink(BaseModel):
    __tablename__ = 'profile_link'

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profile.id"), nullable=True)
    name: Mapped[str] = mapped_column(String)
    link: Mapped[str] = mapped_column(String)
    position: Mapped[int] = mapped_column()

class ProfileMemberType(BaseModel):
    __tablename__ = "profile_member_type"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String)

class ProfileMembers(BaseModel):
    __tablename__ = "profile_member"

    profile_id: Mapped[int] = mapped_column(ForeignKey("profile.id"), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("user.id"), primary_key=True)
    role_id: Mapped[int] = mapped_column(ForeignKey("profile_member_type.id"))

class Profile(BaseModel):
    __tablename__ = "profile"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    slug: Mapped[str] = mapped_column(unique=True)
    name: Mapped[str] = mapped_column(nullable=False)
    about: Mapped[str] = mapped_column(nullable=True)
    avatar_uuid: Mapped[str] = mapped_column(ForeignKey("profile_avatar.uuid", ondelete="SET NULL"), nullable=True)
    # создатель профиля (может быть админом, другим пользователем)
    creator_id: Mapped[int] = mapped_column(ForeignKey("profile.id", ondelete="SET NULL"), nullable=True)
    # владелец профиля (аккаунт, у которого есть доступ ко всем функциям профиля)
    owner_id: Mapped[int] = mapped_column(ForeignKey("user.id", ondelete="SET NULL"), nullable=True)
    created_at: Mapped[datetime] = mapped_column(nullable=True, default=lambda: datetime.now(timezone.utc))
    role: Mapped[int] = mapped_column(nullable=True, default=1)

    links: Mapped[List[ProfileLink]] = relationship(order_by=(ProfileLink.position, ProfileLink.id))
    collections: Mapped[List["Collection"]] = relationship(uselist=True, back_populates="creator")
    cover_uuid: Mapped[str | None] = mapped_column(ForeignKey("profile_cover.uuid", ondelete="SET NULL"))
    cover: Mapped[ProfileCover | None] = relationship()
    avatar: Mapped[ProfileAvatar | None] = relationship()
    unread_notifications: Mapped[List["Notification"]] = relationship(
        primaryjoin="and_(Profile.id==Notification.recipient_id, Notification.read_at.is_(None))",
        viewonly=True,
        uselist=True
    )

    @hybrid_property
    def unread_notifications_count(self):
        return len(self.unread_notifications)

    # @unread_notifications.expression
    # def unread_notifications_count(self):
    #     pass
