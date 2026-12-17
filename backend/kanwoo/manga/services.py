from datetime import datetime

from pytils.translit import slugify
from typing import Optional, Tuple, List

from kanwoo.logs import log_runtime
from kanwoo.frontend_metadata import FrontendMetadataDTO, FrontentMetadataResouceTypeEnum
from kanwoo.profile.entity import AnonymousProfile
from kanwoo.frontend_metadata import FrontendMetadataServiceMixin
from kanwoo.file_storage import FileStorageMixin
from kanwoo.database import DBTransaction
from kanwoo.uuid import UUIDGenerator
from kanwoo.image import ImageServiceFactory
from kanwoo.models import FileModel
from kanwoo.entities import File, FileAction
from kanwoo.moderation.dto import ModerationStatusUpdateDTO
from kanwoo.moderation.entity import ModerationStatus
from kanwoo.moderation.services import ModerationService
from kanwoo.profile.entity import AnonymousProfile
from kanwoo.collection.services import CollectionService

from .models import ( 
    Manga, 
    Poster, 
    PosterFile, 
    Background, 
    PromoName, 
    PromoLogo, 
    PromoBackground,
    MangaSuggestion,
    NameTranslation,
)
from .dto import (
    MangaSuggestionCreateDTO, 
    MangaContextDTO, 
    MangaViewerContextDTO,
    MangaStatDTO,
    CreateMangaDTO,
    UpdateMangaDTO,
    NameTranslationDTO,
)
from .repositories import (
    MangaRepository, 
    MangaSuggestionRepository, 
    MangaStatsRepository,
    MangaStatRepository
)
from .exceptions import MangaNotFoundException, MangaDeleteNotAllowedException, MangaInvalidData
from .permissions import MangaPolicy


class MangaMediaService:
    """ Service for work with manga media files. Don't check permissions! """

    POSTER_SIZES = {
        "thumbnail": (80, 120),
        "small": (200, 300),
        "medium": (400, 600),
        "large": (600, 900),
    }
    BACKGROUND_SIZE = (1920, 1080)
    PROMO_NAME_SIZE = (420, 360)
    PROMO_LOGO_SIZE = (540, 435)
    PROMO_BACKGROUND_SIZE = (1160, 580)

    def __init__(self, file_storage: FileStorageMixin, image_service_factory: ImageServiceFactory, manga_repo: MangaRepository):
        self.image_service_factory = image_service_factory
        self.manga_repo = manga_repo
        self.file_storage = file_storage

    def _save_image(self, image_service, size: Tuple, extension: str, filename: str) -> FileModel:
        file_uuid = UUIDGenerator.generate_uuid_v4()
        path = f"manga/{file_uuid}{extension}"
        image = image_service.resize(size)
        self.file_storage.save(image, path)
        return FileModel(
            uuid=file_uuid,
            path=path,
            filename=filename,
            mimetype=image.content_type,
            file_size=len(image.bytes),
        )

    def set_poster(self, manga: Manga, poster_file: File):
        poster_uuid = UUIDGenerator.generate_uuid_v4()
        poster = Poster(
            uuid=poster_uuid
        )

        image_service = self.image_service_factory.create(poster_file, "JPEG")

        for quality, size in self.POSTER_SIZES.items():
            file = self._save_image(image_service, size, ".jpg", poster_file.filename)

            poster_version = PosterFile(
                uuid=file.uuid,
                file=file,
                poster_uuid=poster_uuid,
                type=quality,
            )

            poster.files.append(poster_version)
                
        
        self.manga_repo.set_poster(manga, poster)

    def set_background(self, manga, background_file: File):
        image_service = self.image_service_factory.create(background_file, "JPEG")

        file = self._save_image(image_service, self.BACKGROUND_SIZE, ".jpg", background_file.filename)
        background = Background(uuid=file.uuid, file=file)

        self.manga_repo.set_background(manga, background)

        return file.uuid

    def set_promo_name(self, manga, promo_name_file: File):
        image_service = self.image_service_factory.create(promo_name_file, "WEBP")

        file = self._save_image(image_service, self.PROMO_NAME_SIZE, ".webp", promo_name_file.filename)
        promo_name = PromoName(uuid=file.uuid, file=file)

        self.manga_repo.set_promo_name(manga, promo_name)

    def set_promo_logo(self, manga, promo_logo_file: File):
        image_service = self.image_service_factory.create(promo_logo_file, "WEBP")

        file = self._save_image(image_service, self.PROMO_LOGO_SIZE, ".webp", promo_logo_file.filename)
        promo_logo = PromoLogo(uuid=file.uuid, file=file)

        self.manga_repo.set_promo_logo(manga, promo_logo)

    def set_promo_background(self, manga, promo_background_file: File):
        image_service = self.image_service_factory.create(promo_background_file, "WEBP")

        file = self._save_image(image_service, self.PROMO_BACKGROUND_SIZE, ".webp", promo_background_file.filename)
        promo_background = PromoBackground(uuid=file.uuid, file=file)

        self.manga_repo.set_promo_background(manga, promo_background)

    def delete_poster(self, manga):
        self.manga_repo.delete_poster(manga)

    def delete_background(self, manga):
        self.manga_repo.delete_background(manga)

    def delete_promo_name(self, manga):
        self.manga_repo.delete_promo_name(manga)

    def delete_promo_logo(self, manga):
        self.manga_repo.delete_promo_logo(manga)

    def delete_promo_background(self, manga):
        self.manga_repo.delete_promo_background(manga)

    def update_poster(self, manga, poster_file: Optional[File]):
        if poster_file:
            self.set_poster(manga, poster_file)
        else:
            self.delete_poster(manga)
    
    def update_background(self, manga, background_file: Optional[File]):
        if background_file:
            self.set_background(manga, background_file)
        else:
            self.delete_background(manga)

    def update_promo_name(self, manga, promo_name_file: Optional[File]):
        if promo_name_file:
            self.set_promo_name(manga, promo_name_file)
        else:
            self.delete_promo_name(manga)

    def update_promo_logo(self, manga, promo_logo_file: Optional[File]):
        if promo_logo_file:
            self.set_promo_logo(manga, promo_logo_file)
        else:
            self.delete_promo_logo(manga)

    def update_promo_background(self, manga, promo_background_file: Optional[File]):
        if promo_background_file:
            self.set_promo_background(manga, promo_background_file)
        else:
            self.delete_promo_background(manga)

class MangaCRUDService:
    def __init__(
        self,
        manga_repo: MangaRepository,
        manga_media_service: MangaMediaService,
        moderation_service: ModerationService,
        db_transaction: DBTransaction,
    ):
        self.manga_repo = manga_repo
        self.manga_media_service = manga_media_service
        self.moderation_service = moderation_service
        self.db_transaction = db_transaction

    def get(self, *, slug: str | None = None, manga_id: int | None = None, actor=None, system=False):
        if manga_id is not None:
            manga = self.manga_repo.get_manga_by_id_from_user(actor, manga_id)
        elif system:
            manga = self.manga_repo.get_manga_by_slug_from_system(slug)
        else:
            manga = self.manga_repo.get_manga_by_slug_from_user(actor, slug)
        if manga is None:
            raise MangaNotFoundException()
        return manga

    def _get_slug(self, name: str, *, fallback: str | None = None):
        base_slug = slugify(name.strip()) or fallback
        if not base_slug:
            raise MangaInvalidData(detail={"slug": ["Invalid slug."]})
        slug = base_slug
        suffix = 1
        while self.manga_repo.get_manga_by_slug_from_system(slug):
            slug = f"{base_slug}{suffix}"
            suffix += 1
        return slug

    def _prepare_name_translations(self, name_translations: list[NameTranslationDTO] | None):
        return [
            NameTranslation(
                position=position,
                lang_id=translation.lang_id,
                name=translation.name
            ) for position, translation in enumerate(name_translations or [])
        ]

    def create(self, creator_id: int, author_id: int | None, data: CreateMangaDTO):
        genres_ids = data.genres_ids or []
        if not self.manga_repo.check_if_genres_exists(genres_ids):
            raise MangaNotFoundException()

        if data.slug:
            slug = self._get_slug(data.slug)
        else:
            slug = self._get_slug(data.name, fallback="manga")

        genres = self.manga_repo.get_genres_by_ids(genres_ids)

        manga = Manga(
            slug=slug,
            name=data.name.strip(),
            description=data.description,
            type_id=data.type_id,
            status_id=data.status_id,
            year=data.year,
            adult_id=data.adult_id,
            genres=genres,
            author_id=author_id,
            creator_id=creator_id,
            name_translations=self._prepare_name_translations(data.name_translations),
            privacy_id=data.privacy_id
        )

        with self.db_transaction:
            if data.poster:
                self.manga_media_service.set_poster(manga, data.poster)
            if data.background:
                self.manga_media_service.set_background(manga, data.background)
            if data.promo_name:
                self.manga_media_service.set_promo_name(manga, data.promo_name)
            if data.promo_logo:
                self.manga_media_service.set_promo_logo(manga, data.promo_logo)
            if data.promo_background:
                self.manga_media_service.set_promo_background(manga, data.promo_background)

            manga = self.manga_repo.create_manga(manga)
            self.db_transaction.flush()
            self.moderation_service.system_update_manga_moderation_status(
                manga,
                ModerationStatusUpdateDTO(
                    status_type_id=ModerationStatus.MODERATION.value,
                    message="Init status",
                ),
                commit=False,
            )

        return manga

    def update(self, manga: Manga, data: UpdateMangaDTO, *, change_author=False, author_id=None):
        slug = slugify(data.slug)
        if not slug or (manga.slug != slug and self.manga_repo.get_manga_by_slug_from_system(slug)):
            raise MangaInvalidData(detail={"slug": ["Invalid slug."]})

        name_translations = self._prepare_name_translations(data.name_translations)

        genres_ids = data.genres_ids or []
        if not self.manga_repo.check_if_genres_exists(genres_ids):
            raise MangaNotFoundException()
        genres = self.manga_repo.get_genres_by_ids(genres_ids)

        with self.db_transaction:
            self.manga_repo.update_manga(manga, {
                "name": data.name,
                "name_translations": name_translations,
                "slug": slug,
                "description": data.description,
                "type_id": data.type_id,
                "status_id": data.status_id,
                "adult_id": data.adult_id,
                "year": data.year,
                "genres": genres,
                "privacy_id": data.privacy_id,
                "author_id": author_id if change_author else manga.author_id,
            })

            if data.poster_action != FileAction.KEEP:
                self.manga_media_service.update_poster(manga, data.poster)
            if data.background_action != FileAction.KEEP:
                self.manga_media_service.update_background(manga, data.background)
            if data.promo_name_action != FileAction.KEEP:
                self.manga_media_service.update_promo_name(manga, data.promo_name)
            if data.promo_logo_action != FileAction.KEEP:
                self.manga_media_service.update_promo_logo(manga, data.promo_logo)
            if data.promo_background_action != FileAction.KEEP:
                self.manga_media_service.update_promo_background(manga, data.promo_background)

        return manga

    def delete(self, manga: Manga):
        with self.db_transaction:
            self.manga_repo.delete_manga(manga)


class MangaService:

    def __init__(
        self, 
        manga_repo: MangaRepository,
        manga_policy: MangaPolicy,
        manga_crud_service: MangaCRUDService,
        collection_service: CollectionService,
        db_transaction: DBTransaction
    ):
        self.manga_repo = manga_repo
        self.manga_policy = manga_policy
        self.manga_crud_service = manga_crud_service
        self.collection_service = collection_service
        self.db_transaction = db_transaction

    def user_get_manga_by_id(self, profile, manga_id):
        if isinstance(profile, AnonymousProfile):
            manga = self.manga_repo.get_manga_by_id_from_user(None, manga_id)
        else:
            manga = self.manga_repo.get_manga_by_id_from_user(profile, manga_id)

        if manga is None:
            raise MangaNotFoundException

        return manga
    
    def user_get_manga_by_slug(self, profile, slug, by_link=False):
        
        manga = self.manga_repo.get_manga_by_slug_from_user(profile, slug, by_link=by_link)

        if manga is None:
            raise MangaNotFoundException()

        return manga
    
    def system_get_manga_by_slug(self, slug):
        manga = self.manga_repo.get_manga_by_slug_from_system(slug)

        if manga is None:
            raise MangaNotFoundException

        return manga
    
    def system_delete_manga(self, manga: Manga):
        self.manga_crud_service.delete(manga)

    def user_delete_manga(self, profile, manga: Manga):
        if not self.manga_policy.can_delete(profile, manga):
            raise MangaDeleteNotAllowedException()
        self.manga_crud_service.delete(manga)

    def user_get_profile_manga(self, actor, profile):
        return self.manga_repo.get_profile_manga(actor, profile.id)

    def user_get_manga_edit_form(self, profile, manga: Manga):
        """ Returns edit form data and blocked fields """
        
        return manga, []

    def user_add_manga_view(self, manga, profile):
        with self.db_transaction:
            manga.update({
                "views": manga.views + 1
            })

    def user_get_manga_context(self, actor, manga):
        context = MangaContextDTO(
            viewer=None
        )

        if not isinstance(actor, AnonymousProfile):
            collections = self.collection_service.user_get_collections_with_manga(actor, manga.id)
            context.viewer = MangaViewerContextDTO(
                collections=[c.id for c in collections]
            )
        return context

class MangaSuggestionService:

    def __init__(self, manga_suggestion_repo: MangaSuggestionRepository):
        self.manga_suggestion_repo = manga_suggestion_repo

    def user_create_suggestion(self, profile, data: MangaSuggestionCreateDTO):
        suggestion = MangaSuggestion(
            name=data.name,
            link=data.link,
            comment=data.comment,
            creator_id=data.creator_id
        )

        suggestion.add(commit=True)
        
        return self.manga_suggestion_repo.create_suggestion(suggestion)
        
    def user_get_suggestion_by_id(self, profile, suggestion_id):
        return self.manga_suggestion_repo.get_suggestion_by_id(suggestion_id)

    def user_get_suggestions(self, profile, resolved=None):
        return self.manga_suggestion_repo.get_suggestions(resolved=resolved)

    def user_resolve_suggestion(self, profile, suggestion):
        return self.manga_suggestion_repo.update_suggestion(suggestion, {"resolved_at": datetime.now()})
    
    def user_get_unresolved_suggestions_count(self, profile):
        return self.manga_suggestion_repo.get_active_suggestions_count()

class MangaStatsService:
    def __init__(
        self, 
        manga_stats_repo: MangaStatsRepository
    ):
        self.manga_stats_repo = manga_stats_repo

    def user_get_most_viewed_manga(self):
        return self.manga_stats_repo.get_most_viewed_manga()

    def user_get_ended_manga(self):
        return self.manga_stats_repo.get_ended_manga()

    def user_get_newest_manga(self):
        return self.manga_stats_repo.get_newest_manga()

    def user_get_manga_with_promo(self):
        return self.manga_stats_repo.get_manga_with_promo()


class MangaStatService:

    def __init__(
        self,
        manga_stat_repo: MangaStatRepository,
        db_transaction: DBTransaction
    ):
        self.manga_stat_repo = manga_stat_repo
        self.db_transaction = db_transaction

    def get(self, manga_slug: str):
        views_count = self.manga_stat_repo.get_views(manga_slug)
        comment_count = self.manga_stat_repo.get_comments(manga_slug)
        saves_count = self.manga_stat_repo.get_saves(manga_slug)

        return MangaStatDTO(
            views=views_count or 0,
            comments=comment_count or 0,
            saves=saves_count or 0
        )

    def add_view(self, manga_slug: str):
        with self.db_transaction:
            self.manga_stat_repo.add_view(manga_slug)
        

class MangaContextService:

    def __init__(
        self,
        collection_service: CollectionService
    ):
        self.collection_service = collection_service

    def get(self, actor, manga):
        context = MangaContextDTO(
            viewer=None
        )

        if not isinstance(actor, AnonymousProfile):
            collections = self.collection_service.user_get_collections_with_manga(actor, manga.id)
            context.viewer = MangaViewerContextDTO(
                collections=[c.id for c in collections]
            )
        return context

class MangaPublicService:

    def __init__(
        self,
        manga_repo: MangaRepository
    ):
        self.manga_repo = manga_repo

    @log_runtime
    def get_manga_by_slug(self, slug: str):
        manga = self.manga_repo.get_manga_by_slug(slug, public=True)

        if manga is None:
            raise MangaNotFoundException()

        return manga
        

class MangaFrontendMetadataService(FrontendMetadataServiceMixin):

    def __init__(
        self,
        manga_public_service: MangaPublicService
    ):
        self.manga_public_service = manga_public_service

    def get(self, slug: str):
        manga = self.manga_public_service.get_manga_by_slug(slug)

        metadata = FrontendMetadataDTO(
            title=f"{manga.name} | kanwoo",
            description=manga.description,
            canonical=f"https://kanwoo.ru/manga/{slug}",
            image=None,
            type=FrontentMetadataResouceTypeEnum.BOOK,
            indexable=True,
            published_at=manga.created_at,
            modified_at=manga.updated_at
        )

        if manga.poster:
            metadata.image = str(manga.poster.medium)

        return metadata