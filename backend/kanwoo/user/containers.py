from dependency_injector import containers, providers

from .repositories import UserRepository
from .services import UserService, UserCachedService

class UserContainer(containers.DeclarativeContainer):

    db_session = providers.Dependency()
    cache = providers.Dependency()

    user_repo = providers.Singleton(
        UserRepository,
        db_session=db_session
    )

    user_cached_service = providers.Factory(
        UserCachedService,
        user_repo=user_repo,
        cache=cache,
    )

    user_service = providers.Factory(
        UserService,
        user_repo=user_repo,
        user_cached_service=user_cached_service,
    )
