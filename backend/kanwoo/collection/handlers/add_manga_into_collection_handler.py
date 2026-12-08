from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, current_profile
from kanwoo.utils import respond
from kanwoo.middleware import require_profile

from kanwoo.collection.schemas import (
    AddMangaIntoCollectionSchema, 
)
from kanwoo.collection.services import CollectionService, CollectionMangaService
from kanwoo.collection.dto import CollectionAddMangaDTO

@require_profile()
@inject
def add_manga_into_collection_handler(
    collection_id,
    collection_manga_service: CollectionMangaService = Provide[AppContainer.collection_container.collection_manga_service],
    collection_service: CollectionService = Provide[AppContainer.collection_container.collection_service]
):
    collection = collection_service.get_collection_by_id_from_user(current_profile, collection_id)

    add_manga_schema = AddMangaIntoCollectionSchema().load({
        "manga_id": request.json.get("manga_id")
    })

    add_manga_dto = CollectionAddMangaDTO(
        manga_id=add_manga_schema.get("manga_id")
    )

    collection_manga_service.add(current_profile, collection, add_manga_dto)

    return respond(data={"success": True})