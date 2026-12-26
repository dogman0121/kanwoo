from dataclasses import dataclass
from datetime import datetime
from typing import Any

from kanwoo.comment.models import Comment
from kanwoo.profile.models import Profile

from .entity import NotificationTypeEnum


@dataclass
class ProfileSubscribedNotification:
    subscriber_id: int


@dataclass
class MangaModeratedNotification:
    moderation_status_id: int

@dataclass
class CommentRepliedNotification:
    reply_id: int

@dataclass
class CommentLikedNotification:
    comment_id: int
    liker_id: int

@dataclass
class CommentDeletedNotification:
    comment_id: int


@dataclass
class CommentRepliedNotificationDetail:
    reply: Comment | None


@dataclass
class ProfileSubscribedNotificationDetail:
    subscriber: Profile | None


NotificationDetail = (
    CommentRepliedNotificationDetail
    | ProfileSubscribedNotificationDetail
    | dict[str, Any]
)


@dataclass
class NotificationDTO:
    id: int
    type_id: NotificationTypeEnum
    detail: NotificationDetail
    created_at: datetime
    read_at: datetime | None
