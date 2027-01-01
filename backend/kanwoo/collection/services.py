from enum import Enum

from kanwoo.exceptions import ApiConflict
from kanwoo.database import DBTransaction
from kanwoo.profile.entity import AnonymousProfile
from kanwoo.profile.models import Profile
from kanwoo.permissions import require_permissions
from .models import Collection
from .repositories import CollectionRepository
from .exceptions import CollectionNotFoundException, CollectionUpdateNotAllowedException, CollectionDeleteNotAllowedException
from .dto import (
    CollectionCreateDTO, 
    CollectionUpdateDTO, 
    CollectionAddMangaDTO, 
    CollectionRemoveMangaDTO, 
    CollectionViewerContextDTO, 
    CollectionContextDTO
)
from .permissions import CollectionPolicy
from .entities import CollectionScope

class CollectionService:

    def __init__(
        self, 
        collection_repo: CollectionRepository,
        db_transaction: DBTransaction
    ):
        self.collection_repo = collection_repo
        self.db_transaction = db_transaction

    def get_public_collections(self, limit=16):
        return self.collection_repo.get_public_collections(limit=limit)

    def get_public_collection_manga(self, collection_id: int):
        return self.collection_repo.get_public_collection_manga(collection_id)

    def get_collection_by_id(self, collection_id):
        return self.collection_repo.get_by_id(collection_id)

    def get_collection_by_id_from_user(
        self, 
        actor: AnonymousProfile | Profile, 
        collection_id: int, 
        by_link: bool = False
    ):
        collection = self.collection_repo.get_collection_by_id_from_user(actor.id, collection_id, by_link=by_link)

        if collection is None or not CollectionPolicy.can_view(actor, collection, by_link=by_link):
            raise CollectionNotFoundException()

        return collection

    def create_collection(self, actor, data: CollectionCreateDTO):
        collection = Collection(
            name=data.name,
            creator_id=actor.id,
            privacy_id=data.privacy_id
        )

        with self.db_transaction:
            self.collection_repo.create_collection(collection)

        return collection

    @require_permissions(CollectionPolicy.can_update)
    def update_collection(self, profile, collection, data: CollectionUpdateDTO):        
        collection.name = data.name
        collection.description = data.description
        collection.privacy_id = data.privacy_id
        
        with self.db_transaction:
            self.collection_repo.update_collection(collection)

        return collection

    @require_permissions(CollectionPolicy.can_delete)
    def delete_collection(self, _, collection):
        with self.db_transaction:
            self.collection_repo.delete_collection(collection)

    def user_get_collections_with_manga(self, actor, manga_id):
        return self.collection_repo.get_collections_with_manga(actor.id, manga_id)


class ProfileCollectionService:

    def __init__(
        self,
        collection_repo: CollectionRepository
    ):
        self.collection_repo = collection_repo

    def get(
        self, 
        actor, 
        profile,
        scope=CollectionScope.ALL,
    ):
        if scope == CollectionScope.ALL:
            return self.collection_repo.get_profile_collections(actor.id, profile.id)
        elif scope == CollectionScope.CREATOR:
            return self.collection_repo.get_profile_owned_collections(actor.id, profile.id)

class CollectionContextService:

    def __init__(
        self,
        collection_repo: CollectionRepository
    ):
        self.collection_repo = collection_repo

    def get(self, actor, collection):
        context = CollectionContextDTO(
            viewer=None
        )
        if not isinstance(actor, AnonymousProfile):
            context.viewer=CollectionViewerContextDTO(
                is_saved=self.collection_repo.check_collection_is_subscribed_by_user(actor.id, collection.id)
            )

        return context

class CollectionSaveService:

    def __init__(
        self,
        collection_repo: CollectionRepository,
        db_transaction: DBTransaction
    ):
        self.collection_repo = collection_repo
        self.db_transaction = db_transaction

    def save(self, actor, collection):
        with self.db_transaction:
            self.collection_repo.save_collection(actor.id, collection.id)

    def unsave(self, actor, collection):
        with self.db_transaction:
            self.collection_repo.unsave_collection(actor.id, collection.id)


class CollectionMangaService:

    def __init__(
        self,
        collection_repo: CollectionRepository,
        db_transaction: DBTransaction
    ):
        self.collection_repo = collection_repo
        self.db_transaction = db_transaction


    @require_permissions(CollectionPolicy.can_view)
    def get(self, _, collection) -> list["Manga"]:
        return collection.manga

    @require_permissions(CollectionPolicy.can_add_manga)
    def add(self, _, collection, add_manga_dto: CollectionAddMangaDTO) -> None:
        if self.collection_repo.check_collection_has_manga(collection.id, add_manga_dto.manga_id):
            raise ApiConflict(error="already_in_collection")
            
        with self.db_transaction:
            self.collection_repo.add_manga_to_collection(collection, add_manga_dto.manga_id)

    @require_permissions(CollectionPolicy.can_remove_manga)
    def remove(self, actor, collection, remove_manga_dto: CollectionRemoveMangaDTO) -> None:
        with self.db_transaction:
            self.collection_repo.remove_manga_from_collection(collection, remove_manga_dto.manga_id)


class CatalogTopicService:

    def __init__(
        self, 
        collection_repo: CollectionRepository
    ):
        self.collection_repo = collection_repo

    def get_list(self):
        return self.collection_repo.get_catalog_topics(public=True)