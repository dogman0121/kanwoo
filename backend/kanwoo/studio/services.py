from functools import partial

from pytils.translit import slugify

from kanwoo.chapter.entity import ChapterPagesOptimizationStatus
from kanwoo.chapter.tasks import optimize_chapter_pages
from kanwoo.chapter.exceptions import ChapterNotFoundException, ChapterUpdateNotAllowed, ChapterWithNumberAlreadyExists
from kanwoo.chapter.models import Chapter, ChapterPage
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.chapter.services.chapter_pages_optimization import ChapterPagesOptimizationService
from kanwoo.exceptions import ApiBadRequest, ApiException, ApiForbidden
from kanwoo.file_storage import CHAPTER_OBJECT_PREFIX, S3Storage
from kanwoo.database import DBTransaction
from kanwoo.entities import FileAction
from kanwoo.manga.dto import CreateMangaDTO, UpdateMangaDTO
from kanwoo.manga.exceptions import (
    MangaCreateNotAllowedException, MangaUpdateNotAllowedException,
)
from kanwoo.manga.models import Manga
from kanwoo.manga.repositories import MangaRepository
from kanwoo.manga.services import MangaCRUDService
from kanwoo.models import FileModel
from kanwoo.profile.dto import CreateProfileDTO, ProfilePermissionDTO, UpdateProfileDTO
from kanwoo.profile.exceptions import ProfileUpdateNotAllowedException
from kanwoo.profile.models import Profile, ProfileLink
from kanwoo.profile.repositories import ProfileRepository
from kanwoo.profile.schemas import AvatarAction
from kanwoo.profile.services import ProfileAvatarService, ProfileCachedService, to_profile_entity
from kanwoo.profile.entities import ProfileEntity, ProfileAuthEntity
from kanwoo.profile.exceptions import ProfileNotFoundException
from kanwoo.translation.entities import ReadingModeEnum
from kanwoo.translation.models import Translation
from kanwoo.translation.repositories import TranslationRepository
from kanwoo.translation.exceptions import (
    TranslationAlreadyExistsException,
    TranslationCreateNotAllowed,
    TranslationNotFoundException,
    TranslationUpdateNotAllowed,
)
from kanwoo.translation.dto import CreateTranslationDTO, TranslationContextDTO, UpdateTranslationDTO
from kanwoo.unit_of_work import UnitOfWork

from .dto import (
    ChapterPageDTO, CreateStudioChapterDTO, UpdateStudioChapterDTO,
    CreateStudioMangaDTO, UpdateStudioMangaDTO,
)
from .permissions import (
    StudioChapterPolicy,
    StudioMangaPolicy,
    StudioProfilePolicy,
    StudioTranslationPolicy,
)


class StudioChapterService:
    def __init__(
        self,
        chapter_repo: ChapterRepository,
        chapter_policy: StudioChapterPolicy,
        translation_policy: StudioTranslationPolicy,
        unit_of_work: UnitOfWork,
        file_storage: S3Storage | None,
        optimization_service: ChapterPagesOptimizationService,
    ):
        self.chapter_repo = chapter_repo
        self.chapter_policy = chapter_policy
        self.translation_policy = translation_policy
        self.unit_of_work = unit_of_work
        self.storage = file_storage
        self.optimization_service = optimization_service

    def create_chapter(self, profile, translation, data: CreateStudioChapterDTO) -> Chapter:
        if not self.translation_policy.can_create_chapters(profile, translation):
            raise ApiForbidden()

        chapter = Chapter(
            translation_id=translation.id,
            creator_id=profile.id,
            chapter=data.chapter,
            privacy_id=data.privacy_id,
            name=data.name,
            extra_number=data.extra_number,
            main_color=data.main_color,
            optimization_status_id=ChapterPagesOptimizationStatus.WAITING.value,
            chapter_pages=[
                ChapterPage(
                    file=self._get_uploaded_file(page.uuid),
                    width=page.width,
                    height=page.height,
                    order=order,
                    is_orig=True,
                    process_status_id=ChapterPagesOptimizationStatus.WAITING.value,
                )
                for order, page in enumerate(data.pages)
            ],
        )

        with self.unit_of_work:
            self.chapter_repo.create_chapter(chapter)
            self.unit_of_work.after_commit(partial(optimize_chapter_pages.delay, chapter.id))
        return chapter

    def update_chapter(self, profile, chapter_id: int, data: UpdateStudioChapterDTO) -> Chapter:
        chapter = self.chapter_repo.get_chapter_by_id(chapter_id, public=False, for_update=True)
        if chapter is None:
            raise ChapterNotFoundException()
        if not self.chapter_policy.can_edit(profile, chapter):
            raise ChapterUpdateNotAllowed()

        with self.unit_of_work:
            number = data.chapter, data.extra_number
            if number != (chapter.chapter, chapter.extra_number) and self.chapter_repo.check_chapter_with_number(
                chapter.translation_id, *number
            ):
                raise ChapterWithNumberAlreadyExists()

            previous_page_order = tuple(page.uuid for page in chapter.chapter_pages)
            has_new_pages = self._update_pages(chapter, data.pages)
            pages_changed = previous_page_order != tuple(page.uuid for page in chapter.chapter_pages)
            if data.main_color_supplied:
                chapter.main_color = data.main_color

            chapter.update({
                "name": data.name,
                "chapter": number[0],
                "extra_number": number[1],
                "privacy_id": data.privacy_id,
            })
            self.chapter_repo.flush_chapter()
            if has_new_pages:
                chapter.optimization_status_id = ChapterPagesOptimizationStatus.WAITING.value

            if has_new_pages or pages_changed:
                chapter.background_color_map = None
                self.unit_of_work.after_commit(partial(optimize_chapter_pages.delay, chapter_id))
            return chapter

    def _update_pages(self, chapter: Chapter, pages: list[ChapterPageDTO]) -> bool:
        existing_pages_dict = {page.uuid: page for page in chapter.chapter_pages}
        has_new_pages = False

        updated_pages = []
        for order, page_from_form in enumerate(pages):
            is_new_page_exists = page_from_form.is_new and page_from_form.uuid in existing_pages_dict
            is_old_page_not_exists = not page_from_form.is_new and page_from_form.uuid not in existing_pages_dict
            if is_new_page_exists or is_old_page_not_exists:
                raise ApiBadRequest(error="invalid_chapter_page", detail={"uuid": page_from_form.uuid})

            if page_from_form.is_new:
                page = ChapterPage(
                    file=self._get_uploaded_file(page_from_form.uuid),
                    width=page_from_form.width,
                    height=page_from_form.height,
                    is_orig=True,
                    process_status_id=ChapterPagesOptimizationStatus.WAITING.value,
                )
                has_new_pages = True
            else:
                page = existing_pages_dict[page_from_form.uuid]

            page.order = order
            updated_pages.append(page)

        chapter.chapter_pages = updated_pages
        return has_new_pages

    def _get_uploaded_file(self, token: str) -> FileModel:
        if self.storage is None:
            raise ApiException(error="upload_storage_unavailable", status_code=503)

        upload = FileModel.get(token)
        if (
            upload is None
            or upload.is_deleted
            or upload.path != f"{CHAPTER_OBJECT_PREFIX}{token}"
            or not self.storage.exists(upload.path)
        ):
            raise ApiBadRequest(error="chapter_page_not_uploaded", detail={"uuid": token})
        return upload

    def get_chapter_by_id(self, actor: Profile, chapter_id: int) -> Chapter:
        chapter = self.chapter_repo.get_chapter_by_id_from_user(actor, chapter_id)
        if chapter is None:
            raise ChapterNotFoundException()

        return chapter

    def get_translation_last_chapter_number_for_create_form(self, actor: Profile, translation: Translation):
        if not self.translation_policy.can_edit(actor, translation):
            raise ApiForbidden()

        return self.chapter_repo.get_translation_last_chapter_number(translation.id)

    def get_translation_chapters(self, actor: Profile, translation: Translation):
        if not self.translation_policy.can_view_chapters(actor, translation):
            raise ApiForbidden()

        chapters = self.chapter_repo.get_translation_chapters(translation.id, public=False)

        return chapters


class StudioMangaService:
    def __init__(
        self,
        manga_crud_service: MangaCRUDService,
        manga_repo: MangaRepository,
        manga_policy: StudioMangaPolicy,
        profile_policy: StudioProfilePolicy,
    ):
        self.manga_crud_service = manga_crud_service
        self.manga_repo = manga_repo
        self.manga_policy = manga_policy
        self.profile_policy = profile_policy

    def get_manga_by_id(self, actor: Profile, manga_id: int) -> Manga:
        return self.manga_crud_service.get(actor=actor, manga_id=manga_id)

    def get_manga_by_slug(self, actor: Profile, slug: str) -> Manga:
        return self.manga_crud_service.get(actor=actor, slug=slug)

    def get_profile_manga(self, actor: Profile, profile: Profile):
        return self.manga_repo.get_profile_manga(actor, profile.id)

    def get_manga_edit_form(self, manga: Manga):
        return manga, []

    def create_manga(self, creator_profile, author_profile, data: CreateStudioMangaDTO):
        if not self.profile_policy.can_create_manga(creator_profile, author_profile):
            raise ApiForbidden()

        if not self.manga_policy.can_create(creator_profile, author_profile):
            raise MangaCreateNotAllowedException()

        return self.manga_crud_service.create(
            creator_profile.id,
            author_profile.id if author_profile else None,
            CreateMangaDTO(
                name=data.name,
                description=data.description,
                type_id=data.type_id,
                status_id=data.status_id,
                adult_id=data.adult_id,
                year=data.year,
                privacy_id=data.privacy_id,
                genres_ids=data.genres_ids,
                poster=data.poster,
                background=data.background,
            ),
        )

    def update_manga(self, profile, manga: Manga, data: UpdateStudioMangaDTO):
        if not self.manga_policy.can_edit(profile, manga):
            raise MangaUpdateNotAllowedException()

        update_data = UpdateMangaDTO(
            slug=data.slug,
            name=data.name,
            description=data.description,
            type_id=data.type_id,
            status_id=data.status_id,
            adult_id=data.adult_id,
            year=data.year,
            privacy_id=data.privacy_id,
            name_translations=data.name_translations,
            genres_ids=data.genres_ids,
            poster=data.poster,
            background=data.background,
            poster_action=data.poster_action,
            background_action=data.background_action,
            promo_name=data.promo_name,
            promo_logo=data.promo_logo,
            promo_background=data.promo_background,
            promo_name_action=data.promo_name_action,
            promo_logo_action=data.promo_logo_action,
            promo_background_action=data.promo_background_action,
        )
        return self.manga_crud_service.update(manga, update_data)


class StudioProfileService:
    def __init__(
        self,
        profile_repo: ProfileRepository,
        profile_avatar_service: ProfileAvatarService,
        profile_policy: StudioProfilePolicy,
        db_transaction: DBTransaction,
        profile_cached_service: ProfileCachedService,
    ):
        self.profile_repo = profile_repo
        self.profile_avatar_service = profile_avatar_service
        self.profile_policy = profile_policy
        self.db_transaction = db_transaction
        self.profile_cached_service = profile_cached_service

    def _get_slug(self, name: str):
        base_slug = slugify(name)
        slug = base_slug
        suffix = 1
        while self.profile_repo.system_get_profile_by_slug(slug):
            slug = f"{base_slug}{suffix}"
            suffix += 1
        return slug

    def create_profile(self, profile, profile_dto: CreateProfileDTO):
        with self.db_transaction:
            profile = Profile(
                name=profile_dto.name,
                slug=self._get_slug(profile_dto.slug),
                about=profile_dto.about,
                creator_id=profile_dto.creator_id,
                owner_id=profile_dto.owner_id,
            )

            self.profile_repo.create_profile(profile)
            self.db_transaction.flush()
            if profile_dto.avatar:
                self.profile_avatar_service.update_profile_avatar(to_profile_entity(profile), profile_dto.avatar)

            return to_profile_entity(profile)

    def update_profile(self, actor: ProfileAuthEntity, profile: ProfileEntity, data: UpdateProfileDTO):
        if not self.profile_policy.can_edit(actor, profile):
            raise ProfileUpdateNotAllowedException()

        if data.links:
            links = [
                ProfileLink(
                    name=l.get("name"),
                    link=l.get("link"),
                    position=position,
                ) for position, l in enumerate(data.links)
            ]
        else:
            links = []

        with self.db_transaction:
            updated = self.profile_repo.update(profile.id, {
                "name": data.name, "slug": data.slug, "about": data.about,
            })
            if updated is None:
                raise ProfileNotFoundException()
            self.profile_repo.add_links(updated, links)
            if data.avatar_action == FileAction.DELETE:
                self.profile_avatar_service.delete_profile_avatar(profile)
            elif data.avatar_action == FileAction.UPDATE:
                self.profile_avatar_service.update_profile_avatar(profile, data.avatar)

        return to_profile_entity(updated)

    def get_profile_by_slug(self, actor: ProfileAuthEntity, slug: str) -> ProfileEntity:
        profile = self.profile_repo.get_profile_by_slug(slug)

        if profile is None or not self.profile_policy.can_view(actor, profile):
            raise ProfileNotFoundException()
        
        return self.profile_cached_service.get(profile.id)

    def get_profile_permission(self, actor: ProfileAuthEntity, profile: ProfileEntity) -> ProfilePermissionDTO:
        return ProfilePermissionDTO(
            edit=self.profile_policy.can_edit(actor, profile),
            delete=self.profile_policy.can_delete(actor, profile),
        )

    def get_profile_by_id(self, actor, profile_id):
        profile = self.profile_repo.get_profile_by_id(profile_id)

        if profile is None or not self.profile_policy.can_view(actor, profile):
            raise ProfileNotFoundException()

        return self.profile_cached_service.get(profile.id)


class StudioTranslationService:

    def __init__(self, 
        translation_repo: TranslationRepository,
        translation_policy: StudioTranslationPolicy,
        manga_policy: StudioMangaPolicy,
        profile_policy: StudioProfilePolicy,
        db_transaction: DBTransaction,
    ):
        self.translation_policy = translation_policy
        self.translation_repo = translation_repo
        self.manga_policy = manga_policy
        self.profile_policy = profile_policy
        self.db_transaction = db_transaction

    def create_manga_translation(
        self,
        actor: Profile,
        owner: Profile,
        manga: Manga,
        data: CreateTranslationDTO,
    ) -> Translation:
        if not (
            self.profile_policy.can_create_translation(actor, owner)
            and self.manga_policy.can_create_translation(actor, manga, official=data.is_official)
        ):
            raise TranslationCreateNotAllowed()

        with self.db_transaction:
            self.translation_repo.lock_manga_for_translation_creation(manga.id)
            if self.translation_repo.check_translation_with_same_lang(owner.id, manga.id, data.lang_id):
                raise TranslationAlreadyExistsException()
            if data.is_official and self.translation_repo.has_official_translation(manga.id, data.lang_id):
                raise TranslationAlreadyExistsException()

            translation = Translation(
                name=data.name,
                lang_id=data.lang_id,
                manga_id=manga.id,
                privacy_id=data.privacy_id,
                owner_id=owner.id,
                creator_id=actor.id,
                is_official=data.is_official,
                default_reading_mode_id=ReadingModeEnum.VERTICAL.value,
            )
            return self.translation_repo.create_translation(translation, commit=False)

    def get_translation_by_id(self, actor, translation_id):
        translation = self.translation_repo.get_translation_by_id(translation_id, public=False)

        if translation is None or not self.translation_policy.can_view(actor, translation):
            raise TranslationNotFoundException()

        return translation

    def get_official_manga_translations(self, manga: Manga):
        return self.translation_repo.get_manga_translations(manga.slug, official=True, public=True)

    def update_translation(self, actor: Profile, translation: Translation, data: UpdateTranslationDTO) -> Translation:
        if not self.translation_policy.can_edit(actor, translation):
            raise TranslationUpdateNotAllowed()

        if data.main_color_supplied:
            translation.main_color = data.main_color

        self.translation_repo.update_translation(
            translation,
            {
                "name": data.name,
                "privacy_id": data.privacy_id,
                "default_reading_mode_id": data.default_reading_mode_id.value,
            },
        )
        return translation

    def get_profile_translations(self, actor: Profile, profile: Profile):
        return self.translation_repo.get_profile_translations(actor, profile)

    def get_translation_context(self, actor, translation):
        return TranslationContextDTO(
            viewer=None,
            manga=translation.manga
        )
