
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, current_profile, respond
from kanwoo.middleware import require_profile
from kanwoo.collection.schemas import GetCollectionSchema
from kanwoo.collection.services import ProfileCollectionService
from kanwoo.collection.entities import CollectionScope

@require_profile()
@inject
def get_collections_list_handler(
    profile_collections_service: ProfileCollectionService = Provide[AppContainer.collection_container.profile_collection_service],
):
    collections = profile_collections_service.get(current_profile, current_profile, scope=CollectionScope.ALL)

    return respond(
        data=GetCollectionSchema().dump(collections, many=True)
    )