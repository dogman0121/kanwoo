from flask_jwt_extended import jwt_required
from flask import request, Blueprint
from dependency_injector.wiring import inject, Provide

from kanwoo import db
from kanwoo import AppContainer, current_profile
from kanwoo.utils import respond
from kanwoo.middleware import require_profile

from kanwoo.collection.schemas import (
    GetCollectionSchema, 
    UpdateCollectionSchema, 
)
from kanwoo.collection.services import CollectionService
from kanwoo.collection.dto import (
    CollectionUpdateDTO, 
)

@require_profile()
@inject
def update_collection_handler(
    collection_id,
    collection_service: CollectionService = Provide[AppContainer.collection_container.collection_service]
):
    collection = collection_service.get_collection_by_id_from_user(current_profile, collection_id)

    update_schema = UpdateCollectionSchema().load(request.json)

    update_dto = CollectionUpdateDTO(
        name=update_schema.get("name"),
        description=update_schema.get("description"),
        privacy_id=update_schema.get("privacy")
    )

    updated_collection = collection_service.update_collection(current_profile, collection, update_dto)

    return respond(data=GetCollectionSchema().dump(updated_collection))