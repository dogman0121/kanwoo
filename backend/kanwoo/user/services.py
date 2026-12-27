import json
from typing import Dict
from kanwoo.cache import CacheMixin
from kanwoo.logs import log_runtime

from .exceptions import UserEmailAlreadyTakenException, UserNotFoundException
from .models import User
from .repositories import UserRepository
from .dto import UserCreateDTO
from .entities import UserEntity


def to_user_entity(user: User) -> UserEntity:
    return UserEntity(user.id, user.email, user.password, user.created_at, user.has_yandex_oauth)


class UserCachedService:
    TTL = 300

    def __init__(self, user_repo: UserRepository, cache: CacheMixin):
        self.user_repo = user_repo
        self.cache = cache

    @log_runtime
    def get(self, id: int) -> UserEntity:
        key = f"user:{id}"
        cached = self.cache.get(key)
        if cached is not None:
            return UserEntity.from_dict(json.loads(cached))

        user = self.user_repo.get_by_id(id)
        if user is None:
            raise UserNotFoundException()

        entity = to_user_entity(user)
        self.cache.set(key, json.dumps(entity.to_dict()), self.TTL)
        return entity


class UserService:

    def __init__(self, user_repo: UserRepository, user_cached_service: UserCachedService):
        self.user_repo = user_repo
        self.user_cached_service = user_cached_service

    def get_user_by_id(self, user_id: int) -> UserEntity:
        return self.user_cached_service.get(user_id)

    def get_user_by_email(self, email: str) -> UserEntity:
        user = self.user_repo.get_by_email(email)

        if user is None:
            raise UserNotFoundException(f"User with email '{email}' not found")

        return to_user_entity(user)

    def create_user(self, create_dto: UserCreateDTO) -> UserEntity:
        try:
            self.get_user_by_email(create_dto.email)

            raise UserEmailAlreadyTakenException("Email already taken")
        except UserNotFoundException:
            pass

        user = User(
            email=create_dto.email,
            password=create_dto.password_hash
        )

        self.user_repo.create_user(user)
        self.user_repo.db_session.flush()
        return to_user_entity(user)

    def update_user(self, user: UserEntity, data: Dict) -> UserEntity:
        updated = self.user_repo.update(user.id, data)
        if updated is None:
            raise UserNotFoundException()
        return to_user_entity(updated)
