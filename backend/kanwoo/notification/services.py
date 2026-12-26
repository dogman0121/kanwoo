from dataclasses import asdict
from datetime import datetime, timedelta, timezone

from kanwoo.comment.services import CommentBatchLoader
from kanwoo.database import DBTransaction
from kanwoo.exceptions import ApiBadRequest
from kanwoo.profile.models import Profile
from kanwoo.profile.services import ProfileBatchLoader

from .dto import (
    CommentRepliedNotification,
    CommentRepliedNotificationDetail,
    MangaModeratedNotification,
    NotificationDTO,
    ProfileSubscribedNotification,
    ProfileSubscribedNotificationDetail,
)
from .entity import NotificationDeleteModeEnum, NotificationTypeEnum
from .exceptions import NotificationDeleteNotAllowed
from .models import Notification
from .permissions import NotificationPolicy
from .repositories import NotificationRepository


class NotificationService:

    def __init__(
        self,
        notification_repo: NotificationRepository,
        notification_policy: NotificationPolicy,
        db_transaction: DBTransaction,
        comment_batch_loader: CommentBatchLoader,
        subscription_window_hours: int,
        profile_batch_loader: ProfileBatchLoader | None = None,
    ):
        self.notification_repo = notification_repo
        self.notification_policy = notification_policy
        self.db_transaction = db_transaction
        self.profile_batch_loader = profile_batch_loader
        self.comment_batch_loader = comment_batch_loader
        self.subscription_window_hours = subscription_window_hours

    def get(self, profile: Profile, page=1, per_page=20) -> tuple[list[NotificationDTO], int]:
        raw_notifications, total_count = self.notification_repo.get_profile_notifications(profile, page, per_page)
        notifications = []

        comments_ids = []
        subscribers_ids = []

        for notification in raw_notifications:
            if notification.type_id == NotificationTypeEnum.COMMENT_REPLIED:
                comments_ids.append(notification.detail['reply_id'])
            elif notification.type_id == NotificationTypeEnum.PROFILE_SUBSCRIBED:
                subscribers_ids.append(notification.detail['subscriber_id'])

        comments = self.comment_batch_loader.load(comments_ids)
        subscribers = self.profile_batch_loader.load(subscribers_ids) if self.profile_batch_loader else {}

        for notification in raw_notifications:
            detail = notification.detail
            if notification.type_id == NotificationTypeEnum.COMMENT_REPLIED:
                detail = CommentRepliedNotificationDetail(
                    reply=comments.get(notification.detail['reply_id']),
                )
            elif notification.type_id == NotificationTypeEnum.PROFILE_SUBSCRIBED:
                detail = ProfileSubscribedNotificationDetail(
                    subscriber=subscribers.get(notification.detail['subscriber_id']),
                )

            notifications.append(NotificationDTO(
                id=notification.id,
                type_id=NotificationTypeEnum(notification.type_id),
                detail=detail,
                created_at=notification.created_at,
                read_at=notification.read_at,
            ))

        return notifications, total_count

    def create(
        self, recipient_id: int,
        data: MangaModeratedNotification | ProfileSubscribedNotification | CommentRepliedNotification,
    ) -> Notification | None:
        notification_types = {
            MangaModeratedNotification: NotificationTypeEnum.MANGA_MODERATED,
            ProfileSubscribedNotification: NotificationTypeEnum.PROFILE_SUBSCRIBED,
            CommentRepliedNotification: NotificationTypeEnum.COMMENT_REPLIED,
        }
        notification_type = notification_types.get(type(data))
        
        if notification_type is None:
            raise TypeError("Unsupported notification dataclass")

        return self.create_event(recipient_id, notification_type, asdict(data))

    def create_event(self, recipient_id: int, notification_type: NotificationTypeEnum, detail: dict):
        flag = {
            NotificationTypeEnum.PROFILE_SUBSCRIBED: "profile_new_subscriptions",
            NotificationTypeEnum.COMMENT_LIKED: "comment_likes",
            NotificationTypeEnum.COMMENT_REPLIED: "comment_replies",
            NotificationTypeEnum.TRANSLATION_CHAPTER_ADDED: "translation_new_chapters",
        }.get(notification_type)
        if flag and not getattr(self.notification_repo.get_settings(recipient_id), flag, True):
            return None

        with self.db_transaction:
            if notification_type == NotificationTypeEnum.PROFILE_SUBSCRIBED:
                subscriber_id = detail.get('subscriber_id')
                if type(subscriber_id) is not int or subscriber_id <= 0:
                    raise ApiBadRequest(error='invalid_subscriber_id')

                # Lock before checking so concurrent subscriptions cannot both pass.
                self.notification_repo.lock_recipient(recipient_id)
                since = datetime.now(timezone.utc) - timedelta(hours=self.subscription_window_hours)
                if self.notification_repo.has_recent_subscription(recipient_id, subscriber_id, since):
                    return None

            notification = Notification(
                recipient_id=recipient_id,
                type_id=notification_type.value,
                detail=detail,
                read_at=None,
            )
            self.notification_repo.create(notification)
            self.db_transaction.flush()

        return notification

    def delete(
        self,
        profile: Profile,
        mode: NotificationDeleteModeEnum,
        notifications_ids: list[int] | None = None,
    ):
        if mode not in (NotificationDeleteModeEnum.ALL, NotificationDeleteModeEnum.SELECTED):
            raise ApiBadRequest(error="invalid_notification_delete_mode")
        notification_ids = list(set(notifications_ids or []))
        if mode == NotificationDeleteModeEnum.SELECTED and not notification_ids:
            raise ApiBadRequest(error="notification_ids_required")

        with self.db_transaction:
            if mode == NotificationDeleteModeEnum.ALL:
                self.notification_repo.delete_all_profile_notifications(profile)
            else:
                notifications = self.notification_repo.get_selected_for_update(notification_ids)
                if (
                    len(notifications) != len(notification_ids)
                    or not self.notification_policy.can_delete(profile, notifications)
                ):
                    raise NotificationDeleteNotAllowed()
                self.notification_repo.delete_selected_profile_notifications(profile, notification_ids)

    def read(self, actor: Profile):
        with self.db_transaction:
            self.notification_repo.read_notifications(actor)
