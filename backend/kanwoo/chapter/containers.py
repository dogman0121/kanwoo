from dependency_injector import providers, containers

from .repositories import ChapterRepository
from kanwoo.chapter.services.chapter_page import ChapterPageService
from kanwoo.chapter.services.chapter_pages_optimization import ChapterPagesOptimizationService
from kanwoo.chapter.services.chapter_dynamic_light import ChapterDynamicLightService
from kanwoo.chapter.services.chapter_dynamic_light_job import ChapterDynamicLightJobService
from kanwoo.chapter.services.chapter import ChapterService
from kanwoo.chapter.services.chapter_context import ChapterContextService
from kanwoo.chapter.services.chapter_public import ChapterPublicService
from kanwoo.chapter.services.chapter_frontend_metadata import ChapterFrontendMetadataService
from .permissions import ChapterPolicy


class ChapterContainer(containers.DeclarativeContainer):

    db_session = providers.Dependency()

    db_transaction = providers.Dependency()
    unit_of_work = providers.Dependency()

    image_service_factory = providers.Dependency()

    file_storage = providers.Dependency()

    chapter_repo = providers.Singleton(
        ChapterRepository,
        db_session
    )

    chapter_policy = providers.Singleton(
        ChapterPolicy
    )

    chapter_dynamic_light_service = providers.Factory(
        ChapterDynamicLightService,
        image_factory=image_service_factory,
        storage=file_storage,
    )

    chapter_dynamic_light_job_service = providers.Factory(
        ChapterDynamicLightJobService,
        repository=chapter_repo,
        storage=file_storage,
        dynamic_light=chapter_dynamic_light_service,
        unit_of_work=unit_of_work,
    )

    chapter_pages_optimization_service = providers.Factory(
        ChapterPagesOptimizationService,
        file_storage=file_storage,
        image_service_factory=image_service_factory,
        chapter_repo=chapter_repo,
    )

    chapter_page_service = providers.Factory(
        ChapterPageService,
        image_service_factory=image_service_factory,
        file_storage=file_storage,
        chapter_repo=chapter_repo
    )

    chapter_service = providers.Factory(
        ChapterService,
        chapter_page_service=chapter_page_service,
        chapter_repo=chapter_repo,
        chapter_policy=chapter_policy,
        db_transaction=db_transaction,
        unit_of_work=unit_of_work,
        pages_optimization_service=chapter_pages_optimization_service,
    )

    chapter_public_service = providers.Factory(
        ChapterPublicService,
        chapter_repo=chapter_repo
    )

    chapter_frontend_metadata_service = providers.Factory(
        ChapterFrontendMetadataService,
        chapter_public_service=chapter_public_service
    )

    chapter_context_service = providers.Factory(
        ChapterContextService
    )
