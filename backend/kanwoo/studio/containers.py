from dependency_injector import containers, providers

from .permissions import (
    StudioChapterPolicy,
    StudioMangaPolicy,
    StudioProfilePolicy,
    StudioTranslationPolicy,
)
from .services import (
    StudioChapterService,
    StudioMangaService,
    StudioProfileService,
    StudioTranslationService,
)


class StudioContainer(containers.DeclarativeContainer):
    db_transaction = providers.Dependency()
    unit_of_work = providers.Dependency()
    file_storage = providers.Dependency()

    manga_container = providers.DependenciesContainer()
    moderation_container = providers.DependenciesContainer()
    profile_container = providers.DependenciesContainer()
    chapter_container = providers.DependenciesContainer()
    translation_container = providers.DependenciesContainer()

    chapter_policy = providers.Singleton(
        StudioChapterPolicy,
        policy=chapter_container.chapter_policy,
    )

    manga_policy = providers.Singleton(
        StudioMangaPolicy,
        policy=manga_container.manga_policy,
    )

    profile_policy = providers.Singleton(
        StudioProfilePolicy,
        policy=profile_container.profile_policy,
    )

    translation_policy = providers.Singleton(
        StudioTranslationPolicy,
        policy=translation_container.translation_policy,
    )

    studio_manga_service = providers.Factory(
        StudioMangaService,
        manga_media_service=manga_container.manga_media_service,
        manga_repo=manga_container.manga_repo,
        manga_policy=manga_policy,
        profile_policy=profile_policy,
        moderation_service=moderation_container.moderation_service,
        db_transaction=db_transaction,
    )

    studio_profile_service = providers.Factory(
        StudioProfileService,
        profile_repo=profile_container.profile_repo,
        profile_avatar_service=profile_container.profile_avatar_service,
        profile_policy=profile_policy,
        db_transaction=db_transaction,
    )

    studio_chapter_service = providers.Factory(
        StudioChapterService,
        chapter_repo=chapter_container.chapter_repo,
        chapter_policy=chapter_policy,
        translation_policy=translation_policy,
        unit_of_work=unit_of_work,
        file_storage=file_storage,
        optimization_service=chapter_container.chapter_pages_optimization_service,
    )

    studio_translation_service = providers.Factory(
        StudioTranslationService,
        translation_repo=translation_container.translation_repo,
        translation_policy=translation_policy,
        manga_policy=manga_policy,
        profile_policy=profile_policy,
        db_transaction=db_transaction,
    )
