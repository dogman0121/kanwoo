from flask import request, Blueprint
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, current_profile
from kanwoo.exceptions import ApiNotFound
from kanwoo.utils import respond
from kanwoo.middleware import load_profile

from kanwoo.collection.schemas import (
    GetCollectionSchema,
    GetCollectionContextSchema
)
from kanwoo.collection.services import CollectionService, CollectionContextService

@load_profile()
@inject
def get_collection_handler(
    collection_id,
    collection_context_service: CollectionContextService = Provide[AppContainer.collection_container.collection_context_service],
    collection_service: CollectionService = Provide[AppContainer.collection_container.collection_service]
):
    collection = collection_service.get_collection_by_id_from_user(current_profile, collection_id)

    collection_context = collection_context_service.get(current_profile, collection)

    return respond(
        data=GetCollectionSchema().dump(collection),
        context=GetCollectionContextSchema().dump(collection_context)
    )