from dependency_injector import containers, providers

from .repositories import CollectionRepository
from .services import (
    CollectionService, 
    CollectionContextService, 
    CollectionMangaService, 
    ProfileCollectionService,
    CollectionSaveService,
    CatalogTopicService
)


class CollectionContainer(containers.DeclarativeContainer):

    db_session = providers.Dependency()

    db_transaction = providers.Dependency()


    collection_repo = providers.Singleton(
        CollectionRepository,
        db_session=db_session
    )

    collection_context_service = providers.Factory(
        CollectionContextService,
        collection_repo=collection_repo
    )

    collection_manga_service = providers.Factory(
        CollectionMangaService,
        collection_repo=collection_repo,
        db_transaction=db_transaction
    )

    profile_collection_service = providers.Factory(
        ProfileCollectionService,
        collection_repo=collection_repo,
    )

    collection_save_service = providers.Factory(
        CollectionSaveService,
        collection_repo=collection_repo,
        db_transaction=db_transaction
    )

    collection_service = providers.Factory(
        CollectionService,
        collection_repo=collection_repo,
        db_transaction=db_transaction,
    )

    catalog_topic_service = providers.Factory(
        CatalogTopicService,
        collection_repo=collection_repo
    )