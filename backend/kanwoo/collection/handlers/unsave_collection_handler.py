from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, current_profile
from kanwoo.utils import respond
from kanwoo.middleware import require_profile
from kanwoo.collection.services import CollectionService, CollectionSaveService


@require_profile()
@inject
def unsave_collection_handler(
    collection_id,
    collection_save_service: CollectionSaveService = Provide[AppContainer.collection_container.collection_save_service],
    collection_service: CollectionService = Provide[AppContainer.collection_container.collection_service]
):
    collection = collection_service.get_collection_by_id_from_user(current_profile, collection_id)

    collection_save_service.unsave(current_profile, collection)

    return respond(data={"success": True})