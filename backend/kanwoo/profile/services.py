import logging
import re
from dataclasses import asdict
from PIL import Image
from pytils.translit import slugify
from sqlalchemy.exc import IntegrityError

from kanwoo.image import ImageServiceFactory
from kanwoo.models import FileModel
from kanwoo.file_storage import FileStorageMixin
from kanwoo.uuid import UUIDGenerator
from kanwoo.database import DBTransaction
from kanwoo.exceptions import ApiBadRequest, ApiConflict, ApiForbidden

from kanwoo.notification.repositories import NotificationRepository

from .dto import AvatarAction, CreateProfileDTO, EditMeDTO, NotificationPreferencesDTO
from .models import Profile, ProfileAvatar, ProfileCover, ProfileLink
from .repositories import ProfileRepository
from .exceptions import ProfileNotFoundException
from .permissions import ProfileAuthPolicy

class ProfileAvatarService:
    AVATAR_SIZE = (120, 120)

    def __init__(
            self, 
            storage: FileStorageMixin,
            image_service_factory: ImageServiceFactory, 
            profile_repo: ProfileRepository
        ):
        self.image_service_factory = image_service_factory
        self.profile_repo = profile_repo
        self.storage = storage

    def __get_avatar_path(self, uuid, ext):
        return f"profiles/{uuid}{ext}"

    def update_profile_avatar(self, profile, avatar_file):
        image_service = self.image_service_factory.create(avatar_file, "JPEG")

        avatar_resized_file = image_service.resize(self.AVATAR_SIZE)
        avatar_uuid = UUIDGenerator.generate_uuid_v4()
        avatar_path = self.__get_avatar_path(avatar_uuid, ".jpg")

        profile_avatar = ProfileAvatar(
            uuid=avatar_uuid,
            file=FileModel(
                uuid=avatar_uuid,
                path=avatar_path,
                filename=avatar_file.filename,
                mimetype=avatar_resized_file.content_type,
                file_size=len(avatar_resized_file.bytes),
            ),
        )

        self.storage.save(avatar_resized_file, avatar_path)

        self.profile_repo.update_avatar(profile, profile_avatar)


    def prepare_avatar(self, upload):
        stored_file, image = self._prepare_webp(upload, self.AVATAR_SIZE, max_megabytes=4)
        return ProfileAvatar(uuid=stored_file.uuid, file=stored_file), image

    def prepare_cover(self, upload):
        stored_file, image = self._prepare_webp(
            upload, (1800, 400), max_megabytes=10, minimum_size=(900, 200),
        )
        return ProfileCover(uuid=stored_file.uuid, file=stored_file), image

    def _prepare_webp(self, upload, size, *, max_megabytes, minimum_size=None):
        if len(upload.bytes) > max_megabytes * 1024 * 1024:
            raise ApiBadRequest(error="image_too_large")
        try:
            image = self.image_service_factory.create(upload, "WEBP")
            width, height = image.size
            if width * height > 25_000_000:
                raise ApiBadRequest(error="invalid_image")
            if minimum_size and (
                width < minimum_size[0] or height < minimum_size[1] or width * size[1] != height * size[0]
            ):
                raise ApiBadRequest(error="invalid_image")
            file = image.resize(size, fit=True)
        except (ValueError, OSError, Image.DecompressionBombError) as exc:
            raise ApiBadRequest(error="invalid_image") from exc

        uuid = UUIDGenerator.generate_uuid_v4()
        stored_file = FileModel(
            uuid=uuid, path=f"profiles/{uuid}.webp", filename=upload.filename,
            mimetype=file.content_type, file_size=len(file.bytes),
        )
        return stored_file, file

    def delete_profile_avatar(self, profile):
        self.profile_repo.delete_avatar(profile)


class MeService:
    def __init__(
        self,
        profile_repo: ProfileRepository,
        db_transaction: DBTransaction,
        profile_avatar_service: ProfileAvatarService,
        notification_repo: NotificationRepository,
    ):
        self.profile_repo = profile_repo
        self.db_transaction = db_transaction
        self.profile_avatar_service = profile_avatar_service
        self.notification_repo = notification_repo

    @staticmethod
    def _check_profile(profile, profile_id):
        if profile.id != profile_id:
            raise ApiConflict(error="profile_changed")

    def get_notification_settings(self, profile: Profile):
        return self.notification_repo.get_settings(profile.id) or {"profile_id": profile.id}

    def update_notification_settings(self, profile: Profile, dto: NotificationPreferencesDTO):
        self._check_profile(profile, dto.profile_id)
        changes = {key: value for key, value in asdict(dto).items()
                   if key != "profile_id" and value is not None}
        with self.db_transaction:
            settings = self.notification_repo.get_settings(profile.id, lock=True)
            if settings is None:
                settings = self.notification_repo.add_settings(profile.id)
            settings.update(changes)
        return settings

    def update_profile(self, profile: Profile, dto: EditMeDTO):
        self._check_profile(profile, dto.profile_id)
        slug = dto.slug
        if slug != profile.slug:
            if slug in {"me", "check_slug"} or not re.fullmatch(r"[a-z0-9_]{1,32}", slug):
                raise ApiBadRequest(error="invalid_slug")
            if self.profile_repo.system_get_profile_by_slug(slug):
                raise ApiConflict(error="slug_taken")

        media_service = self.profile_avatar_service
        avatar_file = dto.files.get("avatar")
        cover_file = dto.files.get("cover")
        for action, upload in ((dto.avatar, avatar_file), (dto.cover, cover_file)):
            if (action == AvatarAction.UPDATE) != (upload is not None):
                raise ApiBadRequest(error="invalid_image")

        avatar, avatar_image = media_service.prepare_avatar(avatar_file) if avatar_file is not None else (None, None)
        cover, cover_image = media_service.prepare_cover(cover_file) if cover_file is not None else (None, None)

        saved = []
        try:
            with self.db_transaction:
                profile.slug = slug
                profile.name = dto.name.strip()
                profile.about = dto.about
                existing_links = [{"name": link.name, "link": link.link} for link in profile.links]
                if dto.links != existing_links:
                    self.profile_repo.add_links(profile, [
                        ProfileLink(position=position, **link) for position, link in enumerate(dto.links)
                    ])

                if avatar:
                    self.profile_repo.update_avatar(profile, avatar)
                elif dto.avatar == AvatarAction.REMOVE:
                    self.profile_repo.delete_avatar(profile)

                if cover or dto.cover == AvatarAction.REMOVE:
                    if profile.cover:
                        profile.cover.delete()
                    profile.cover = cover

                self.db_transaction.flush()
                for media, file in ((avatar, avatar_image), (cover, cover_image)):
                    if media is not None:
                        media_service.storage.save(file, media.path)
                        saved.append(media.path)
        except Exception as exc:
            for path in saved:
                try:
                    media_service.storage.delete(path)
                except Exception:
                    logging.exception("Could not remove uncommitted profile image %s", path)
            if isinstance(exc, IntegrityError):
                existing = self.profile_repo.system_get_profile_by_slug(slug)
                if existing and existing.id != profile.id:
                    raise ApiConflict(error="slug_taken") from exc
            raise


class ProfileCRUDService:
    def __init__(
        self,
        profile_repo: ProfileRepository,
        db_transaction: DBTransaction,
        profile_avatar_service: ProfileAvatarService,
    ):
        self.profile_repo = profile_repo
        self.db_transaction = db_transaction
        self.profile_avatar_service = profile_avatar_service

    def _get_slug(self, name: str):
        base_slug = slugify(name.strip()) or "profile"
        slug = base_slug
        while self.profile_repo.system_get_profile_by_slug(slug) is not None:
            slug = f"{base_slug}-{UUIDGenerator.generate_uuid_v4()[:4]}"
        return slug

    def create(self, profile_dto: CreateProfileDTO):
        with self.db_transaction:
            while True:
                profile = Profile(
                    name=profile_dto.name,
                    slug=self._get_slug(profile_dto.slug or profile_dto.name),
                    about=profile_dto.about,
                    creator_id=profile_dto.creator_id,
                    owner_id=profile_dto.owner_id,
                )
                try:
                    # Preserve the account if another request takes the slug.
                    with self.profile_repo.db_session.begin_nested():
                        self.profile_repo.create_profile(profile)
                        self.db_transaction.flush()
                    break
                except IntegrityError:
                    if self.profile_repo.system_get_profile_by_slug(profile.slug) is None:
                        raise

            if profile_dto.avatar:
                self.profile_avatar_service.update_profile_avatar(profile, profile_dto.avatar)

            return profile


class ProfileAuthService:

    def __init__(
            self,
            profile_repo: ProfileRepository,
            profile_auth_policy: ProfileAuthPolicy,
            profile_crud_service: ProfileCRUDService,
        ):
        self.profile_repo = profile_repo
        self.profile_auth_policy = profile_auth_policy
        self.profile_crud_service = profile_crud_service

    def user_create_profile(self, user, data: CreateProfileDTO):
        if user.id != data.owner_id:
            raise ValueError("User must be creator")
        
        return self.profile_crud_service.create(data)
    
    def system_create_profile(self, data: CreateProfileDTO):
        return self.profile_crud_service.create(data)
    
    def system_get_profile_by_id(self, profile_id):
        profile = self.profile_repo.system_get_profile_by_id(profile_id)

        if profile is None:
            raise ProfileNotFoundException
        return profile
    
    def system_get_profile_by_slug(self, slug: str) -> Profile:
        profile = self.profile_repo.system_get_profile_by_slug(slug)

        if profile is None:
            raise ProfileNotFoundException

        return profile
        
    def user_get_user_profiles(self, user):
        return self.profile_repo.get_user_profiles(user.id)
    
    def system_check_user_access_for_profile(self, user, profile):
        return self.profile_auth_policy.can_use(user, profile)

    def select_profile(self, user, profile_id):
        profile = self.profile_repo.user_get_profile_by_id(profile_id)
        
        if profile is None:
            raise ProfileNotFoundException()
        if not self.profile_auth_policy.can_use(user, profile):
            raise ApiForbidden()
        return profile

    def is_slug_available(self, slug):
        return self.profile_repo.system_get_profile_by_slug(slug) is None
        

class ProfilePublicService:
    def __init__(self, profile_repo: ProfileRepository):
        self.profile_repo = profile_repo

    def get_profile_by_id(self, profile_id: int) -> Profile:
        profile = self.profile_repo.get_profile_by_id(profile_id)
        if profile is None:
            raise ProfileNotFoundException()
        return profile

    def get_profile_by_slug(self, slug: str) -> Profile:
        profile = self.profile_repo.user_get_profile_by_slug(slug)
        if profile is None:
            raise ProfileNotFoundException()
        return profile


class ProfileBatchLoader:
    def __init__(
        self,
        profile_repo: ProfileRepository
    ):
        self.profile_repo = profile_repo

    def load(self, ids: list[int]) -> dict[int, Profile]:
        profiles_ids = set(ids)
        if not profiles_ids:
            return {}
        profiles = self.profile_repo.get_profiles_by_ids(profiles_ids)

        dct = {}
        for profile in profiles:
            dct[profile.id] = profile

        return dct
