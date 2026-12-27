from dependency_injector import containers, providers

from .repositories import PostRepository
from .services import PostCRUDService, PostPublicService, PostContextService
from .permissions import PostPolicy


class PostContainer(containers.DeclarativeContainer):
    db_session = providers.Dependency()
    db_transaction = providers.Dependency()
    post_repo = providers.Singleton(PostRepository, db_session=db_session)
    post_policy = providers.Singleton(PostPolicy)
    post_crud_service = providers.Factory(
        PostCRUDService, post_repo=post_repo, db_transaction=db_transaction,
    )
    post_public_service = providers.Factory(
        PostPublicService, post_repo=post_repo, post_policy=post_policy,
        post_crud_service=post_crud_service, db_transaction=db_transaction,
    )
    post_context_service = providers.Factory(PostContextService, post_policy=post_policy, post_repo=post_repo)
