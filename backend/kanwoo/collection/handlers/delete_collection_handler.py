from dependency_injector.wiring import inject, Provide

from kanwoo import db
from kanwoo import AppContainer, current_profile
from kanwoo.utils import respond
from kanwoo.middleware import require_profile

from kanwoo.collection.services import CollectionService

@require_profile()
@inject
def delete_collection_handler(
    collection_id,
    collection_service: CollectionService = Provide[AppContainer.collection_container.collection_service]
):
    collection = collection_service.get_collection_by_id_from_user(current_profile, collection_id)

    collection_service.delete_collection(current_profile, collection)

    return respond(data={"success": True})