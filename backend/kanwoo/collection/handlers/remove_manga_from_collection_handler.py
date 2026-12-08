from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, current_profile
from kanwoo.utils import respond
from kanwoo.middleware import require_profile

from kanwoo.collection.schemas import (
    RemoveMangaFromCollectionSchema
)
from kanwoo.collection.services import CollectionService, CollectionMangaService
from kanwoo.collection.dto import CollectionRemoveMangaDTO


@require_profile()
@inject
def remove_manga_from_collection_handler(
    collection_id,
    collection_manga_service: CollectionMangaService = Provide[AppContainer.collection_container.collection_manga_service],
    collection_service: CollectionService = Provide[AppContainer.collection_container.collection_service]
):
    collection = collection_service.get_collection_by_id_from_user(current_profile, collection_id)

    remove_manga_schema = RemoveMangaFromCollectionSchema().load(request.json)

    remove_manga_dto = CollectionRemoveMangaDTO(
        manga_id=remove_manga_schema.get("manga_id")
    )

    collection_manga_service.remove(current_profile, collection, remove_manga_dto)

    return respond(data={"success": True})