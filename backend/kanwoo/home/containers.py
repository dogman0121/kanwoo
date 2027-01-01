from dependency_injector import providers, containers

from .services import HomeService

class HomeContainer(containers.DeclarativeContainer):

    db_session = providers.Dependency()

    reading_bookmark_service = providers.Dependency()
    chapter_public_service = providers.Dependency()
    manga_category_service = providers.Dependency()
    manga_promo_service = providers.Dependency()

    collection_service = providers.Dependency()
    post_public_service = providers.Dependency()
    post_context_service = providers.Dependency()

    home_service = providers.Factory(
        HomeService,
        chapter_public_service=chapter_public_service,
        manga_category_service=manga_category_service,
        manga_promo_service=manga_promo_service,
        collection_service=collection_service,
        post_public_service=post_public_service,
        post_context_service=post_context_service,
        reading_bookmark_service=reading_bookmark_service
    )
