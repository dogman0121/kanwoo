from dataclasses import asdict

from kanwoo.database import DBTransaction
from kanwoo.exceptions import ApiBadRequest
from kanwoo.profile.models import Profile

from .dto import MangaModeratedNotification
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
    ):
        self.notification_repo = notification_repo
        self.notification_policy = notification_policy
        self.db_transaction = db_transaction

    def get(self, profile: Profile, page=1, per_page=20):
        return self.notification_repo.get_profile_notifications(profile, page, per_page)

    def create(self, recipient_id: int, data: MangaModeratedNotification) -> Notification:
        notification_types = {
            MangaModeratedNotification: NotificationTypeEnum.MANGA_MODERATED,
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

        notification = Notification(
            recipient_id=recipient_id,
            type_id=notification_type.value,
            detail=detail,
            read_at=None,
        )
        with self.db_transaction:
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
