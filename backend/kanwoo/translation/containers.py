from dependency_injector import containers, providers

from .repositories import TranslationRepository
from .services import TranslationService, MangaTranslationService, TranslationPublicService
from .services import TranslationPolicy

class TranslationContainer(containers.DeclarativeContainer):

    db_session = providers.Dependency()

    db_transaction = providers.Dependency()

    translation_repo = providers.Singleton(
        TranslationRepository,
        db_session=db_session
    )

    translation_policy = providers.Singleton(
        TranslationPolicy
    )

    translation_service = providers.Factory(
        TranslationService,
        translation_repo=translation_repo,
        translation_policy=translation_policy,
        db_transaction=db_transaction
    )

    translation_public_service = providers.Factory(
        TranslationPublicService,
        translation_repo=translation_repo
    )

    manga_translation_service = providers.Factory(
        MangaTranslationService,
        translation_repo=translation_repo
    )