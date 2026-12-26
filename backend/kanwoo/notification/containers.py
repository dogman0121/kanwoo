from dependency_injector import containers, providers

from .repositories import NotificationRepository
from .services import NotificationService
from .permissions import NotificationPolicy

class NotificationContainer(containers.DeclarativeContainer):

    db_session = providers.Dependency()

    db_transaction = providers.Dependency()

    comment_batch_loader = providers.Dependency()

    profile_batch_loader = providers.Dependency()

    config = providers.Configuration()

    notification_repo = providers.Singleton(
        NotificationRepository,
        db_session=db_session
    )

    notification_policy = providers.Factory(
        NotificationPolicy
    )

    notification_service = providers.Factory(
        NotificationService,
        subscription_window_hours=config.SUBSCRIPTION_WINDOW_HOURS.as_int(),
        comment_batch_loader=comment_batch_loader,
        profile_batch_loader=profile_batch_loader,
        db_transaction=db_transaction,
        notification_policy=notification_policy,
        notification_repo=notification_repo
    )
