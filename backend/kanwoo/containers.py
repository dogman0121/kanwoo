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
from kanwoo.studio.containers import StudioContainer
from kanwoo.settings.containers import SettingsContainer
from kanwoo.comment.containers import CommentContainer
from kanwoo.post.containers import PostContainer
from kanwoo.notification.containers import NotificationContainer
from kanwoo.notification.conf import NotificationConfig
from kanwoo.flask_admin.containers import FlaskAdminContainer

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

    flask_admin_container = providers.Container(
        FlaskAdminContainer,
        config=config,
        cache=cache,
    )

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
        db_session=db_session,
        cache=cache,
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

    comment_container = providers.Container(
        CommentContainer,
        db_session=db_session,
        db_transaction=db_transaction,
    )

    notification_config = providers.Configuration(default={
        'SUBSCRIPTION_WINDOW_HOURS': NotificationConfig.SUBSCRIPTION_WINDOW_HOURS,
    })

    notification_container = providers.Container(
        NotificationContainer,
        config=notification_config,
        comment_batch_loader=comment_container.comment_batch_loader,
        db_session=db_session,
        db_transaction=db_transaction
    )

    comment_container.notification_service.override(notification_container.notification_service)

    profile_container = providers.Container(
        ProfileContainer,
        cache=cache,
        notification_repo=notification_container.notification_repo,
        db_session=db_session,
        file_storage=file_storage,
        image_service_factory=image_service_factory,
        db_transaction=db_transaction
    )

    notification_container.profile_batch_loader.override(profile_container.profile_batch_loader)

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

    studio_container = providers.Container(
        StudioContainer,
        db_transaction=db_transaction,
        unit_of_work=unit_of_work,
        file_storage=file_storage,
        manga_container=manga_container,
        profile_container=profile_container,
        chapter_container=chapter_container,
        translation_container=translation_container,
    )


    chapter_pages_optimization_service = chapter_container.chapter_pages_optimization_service

    reading_progress_container = providers.Container(
        ReadingProgressContainer,
        db_session=db_session,
        db_transaction=db_transaction,
        manga_translation_service=translation_container.manga_translation_service
    )

    post_container = providers.Container(
        PostContainer,
        db_session=db_session,
        db_transaction=db_transaction
    )

    home_container = providers.Container(
        HomeContainer,
        db_session=db_session,
        reading_bookmark_service=reading_progress_container.reading_bookmark_service,
        chapter_public_service=chapter_container.chapter_public_service,
        manga_category_service=manga_container.manga_category_service,
        collection_service=collection_container.collection_service,
        post_public_service=post_container.post_public_service,
        post_context_service=post_container.post_context_service,
        manga_promo_service=manga_container.manga_promo_service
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
        report_container=report_container,
        profile_container=profile_container,
    )

    search_container = providers.Container(
        SearchContainer,
        db_session=db_session
    )



    settings_container = providers.Container(
        SettingsContainer
    )
