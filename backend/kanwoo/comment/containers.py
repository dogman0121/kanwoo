from dependency_injector import containers, providers

from .repositories import CommentRepository
from .services import (
    CommentBatchLoader,
    CommentCRUDService,
    CommentPublicService,
    CommentReplyService,
    CommentService,
)
from .permissions import CommentPolicy

class CommentContainer(containers.DeclarativeContainer):

    db_session = providers.Dependency()

    db_transaction = providers.Dependency()

    notification_service = providers.Dependency()

    comment_repo = providers.Singleton(
        CommentRepository,
        db_session=db_session
    )

    comment_batch_loader = providers.Factory(
        CommentBatchLoader,
        comment_repo=comment_repo,
    )

    comment_policy = providers.Factory(
        CommentPolicy
    )

    comment_crud_service = providers.Factory(
        CommentCRUDService,
        db_transaction=db_transaction,
        comment_repo=comment_repo,
    )

    comment_public_service = providers.Factory(
        CommentPublicService,
        comment_crud_service=comment_crud_service,
        comment_policy=comment_policy,
        comment_repo=comment_repo,
    )

    comment_reply_service = providers.Factory(
        CommentReplyService,
        comment_repo=comment_repo,
        notification_service=notification_service,
        db_transaction=db_transaction,
    )

    comment_service = providers.Factory(
        CommentService,
        comment_repo=comment_repo,
        db_transaction=db_transaction,
    )
