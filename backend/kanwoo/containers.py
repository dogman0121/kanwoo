from dependency_injector import containers, providers

from kanwoo.email import EmailService
from kanwoo.image import ImageServiceFactory
from kanwoo.user.containers import UserContainer
from kanwoo.main.containers import MainContainer
from kanwoo.auth.containers import AuthContainer
from kanwoo.profile.containers import ProfileContainer
from kanwoo.manga.containers import MangaContainer
from kanwoo.translation.containers import TranslationContainer
from kanwoo.chapter.containers import ChapterContainer
from kanwoo.home.containers import HomeContainer
from kanwoo.moderation.containers import ModerationContainer
from kanwoo.report.containers import ReportContainer
from kanwoo.admin.containers import AdminContainer
from kanwoo.reading_progress.containers import ReadingProgressContainer
from kanwoo.search.containers import SearchContainer
from kanwoo.collection.containers import CollectionContainer
from kanwoo.database import DBTransaction
from kanwoo.unit_of_work import UnitOfWork
from kanwoo.studio.services import StudioChapterService, StudioMangaService, StudioProfileService, StudioTranslationService
from kanwoo.settings.containers import SettingsContainer
from kanwoo.comment.containers import CommentContainer
from kanwoo.post.containers import PostContainer
from kanwoo.notification.containers import NotificationContainer

class AppContainer(containers.DeclarativeContainer):

    config = providers.Configuration()
    db_session = providers.Dependency()
    db_transaction = providers.Factory(
        DBTransaction,
        db_session=db_session
    )

    unit_of_work = providers.Factory(UnitOfWork, db_session=db_session)

    file_storage = providers.Dependency()
    cache = providers.Dependency()

    email_service = providers.Factory(
        EmailService
    )

    moderation_container = providers.Container(
        ModerationContainer,
        db_session=db_session
    )

    image_service_factory = providers.Factory(
        ImageServiceFactory
    )

    collection_container = providers.Container(
        CollectionContainer,
        db_session=db_session,
        db_transaction= db_transaction,
    )

    user_container = providers.Container(
        UserContainer,
        db_session=db_session
    )

    auth_container = providers.Container(
        AuthContainer,
        email_service=email_service,
        cache=cache,
        user_service=user_container.user_service,
        config=config,
        db_transaction=db_transaction,
        user_repo=user_container.user_repo,
        db_session=db_session
    )

    main_container = providers.Container(
        MainContainer,
        db_session=db_session
    )

    profile_container = providers.Container(
        ProfileContainer,
        db_session=db_session,
        file_storage=file_storage,
        image_service_factory=image_service_factory,
        db_transaction=db_transaction
    )

    manga_container = providers.Container(
        MangaContainer,
        image_service_factory=image_service_factory,
        file_storage=file_storage,
        db_session=db_session,
        moderation_service=moderation_container.moderation_service,
        collection_service=collection_container.collection_service,
        db_transaction=db_transaction
    )

    translation_container = providers.Container(
        TranslationContainer,
        db_session=db_session,
        db_transaction=db_transaction
    )

    chapter_container = providers.Container(
        ChapterContainer,
        image_service_factory=image_service_factory,
        file_storage=file_storage,
        db_session=db_session,
        db_transaction=db_transaction,
        unit_of_work=unit_of_work,
    )

    studio_manga_service = providers.Factory(
        StudioMangaService,
        manga_media_service=manga_container.manga_media_service,
        manga_repo=manga_container.manga_repo,
        manga_policy=manga_container.manga_policy,
        moderation_service=moderation_container.moderation_service,
        db_transaction=db_transaction,
    )

    studio_profile_service = providers.Factory(
        StudioProfileService,
        profile_repo=profile_container.profile_repo,
        profile_avatar_service=profile_container.profile_avatar_service,
        profile_policy=profile_container.profile_policy,
        db_transaction=db_transaction,
    )

    studio_chapter_service = providers.Factory(
        StudioChapterService,
        chapter_repo=chapter_container.chapter_repo,
        chapter_policy=chapter_container.chapter_policy,
        unit_of_work=unit_of_work,
        file_storage=file_storage,
        optimization_service=chapter_container.chapter_pages_optimization_service,
    )

    studio_translation_service = providers.Factory(
        StudioTranslationService,
        translation_repo=translation_container.translation_repo,
        translation_policy=translation_container.translation_policy
    )

    chapter_pages_optimization_service = chapter_container.chapter_pages_optimization_service

    reading_progress_container = providers.Container(
        ReadingProgressContainer,
        db_session=db_session,
        db_transaction=db_transaction,
        manga_translation_service=translation_container.manga_translation_service
    )

    home_container = providers.Container(
        HomeContainer,
        db_session=db_session,
        reading_bookmark_service=reading_progress_container.reading_bookmark_service,
        chapter_service=chapter_container.chapter_service,
        manga_stats_service=manga_container.manga_stats_service
    )

    report_container = providers.Container(
        ReportContainer,
        db_transaction=db_transaction,
        db_session=db_session
    )

    admin_container = providers.Container(
        AdminContainer,
        db_session=db_session,
        main_container=main_container,
        moderation_container=moderation_container,
        manga_container=manga_container,
        report_container=report_container
    )

    search_container = providers.Container(
        SearchContainer,
        db_session=db_session
    )



    settings_container = providers.Container(
        SettingsContainer
    )

    post_container = providers.Container(
        PostContainer,
        db_session=db_session,
        db_transaction=db_transaction
    )
    notification_container = providers.Container(
        NotificationContainer,
        db_session=db_session,
        db_transaction=db_transaction
    )

    comment_container = providers.Container(
        CommentContainer,
        db_session=db_session,
        db_transaction=db_transaction
    )
