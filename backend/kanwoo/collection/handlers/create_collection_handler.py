from flask_jwt_extended import jwt_required
from flask import request, Blueprint
from dependency_injector.wiring import inject, Provide

from kanwoo import db
from kanwoo import AppContainer, current_profile
from kanwoo.utils import respond
from kanwoo.middleware import require_profile

from kanwoo.collection.schemas import (
    CreateCollectionSchema, 
    GetCollectionSchema, 
)
from kanwoo.collection.services import CollectionService
from kanwoo.collection.dto import (
    CollectionCreateDTO,  
)

@require_profile()
@inject
def create_collection_handler(
    collection_service: CollectionService = Provide[AppContainer.collection_container.collection_service]
):
    create_schema = CreateCollectionSchema().load(request.json)

    create_dto = CollectionCreateDTO(
        name=create_schema.get("name"),
        privacy_id=create_schema.get("privacy")
    )

    collection = collection_service.create_collection(current_profile, create_dto)

    return respond(data=GetCollectionSchema().dump(collection)), 201