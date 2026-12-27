from dependency_injector import containers, providers

from .repositories import ProfileRepository
from .services import MeService, ProfileAuthService, ProfileAvatarService, ProfileBatchLoader, ProfileCRUDService, ProfilePublicService
from .permissions import ProfilePolicy, ProfileAuthPolicy
from .services import ProfileCachedService, ProfileAuthCachedService

class ProfileContainer(containers.DeclarativeContainer):

    db_session = providers.Dependency()
    cache = providers.Dependency()

    image_service_factory = providers.Dependency()

    file_storage = providers.Dependency()

    db_transaction = providers.Dependency()

    notification_repo = providers.Dependency()

    profile_repo = providers.Singleton(
        ProfileRepository,
        db_session
    )

    profile_cached_service = providers.Factory(
        ProfileCachedService, profile_repo=profile_repo, cache=cache,
    )

    profile_auth_cached_service = providers.Factory(
        ProfileAuthCachedService, profile_repo=profile_repo, cache=cache,
    )

    profile_batch_loader = providers.Factory(
        ProfileBatchLoader,
        profile_repo=profile_repo,
    )

    profile_avatar_service = providers.Factory(
        ProfileAvatarService,
        image_service_factory=image_service_factory,
        storage=file_storage,
        profile_repo=profile_repo
    )

    me_service = providers.Factory(
        MeService,
        profile_repo=profile_repo,
        profile_avatar_service=profile_avatar_service,
        notification_repo=notification_repo,
        db_transaction=db_transaction,
    )

    profile_auth_policy = providers.Singleton(
        ProfileAuthPolicy
    )

    profile_policy = providers.Singleton(
        ProfilePolicy
    )

    profile_crud_service = providers.Factory(
        ProfileCRUDService,
        profile_repo=profile_repo,
        profile_avatar_service=profile_avatar_service,
        db_transaction=db_transaction
    )

    profile_auth_service = providers.Factory(
        ProfileAuthService,
        profile_repo=profile_repo,
        profile_auth_policy=profile_auth_policy,
        profile_crud_service=profile_crud_service,
        profile_auth_cached_service=profile_auth_cached_service,
    )

    profile_public_service = providers.Factory(
        ProfilePublicService,
        profile_repo=profile_repo,
        profile_cached_service=profile_cached_service,
    )
