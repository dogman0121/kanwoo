from dependency_injector.wiring import Provide, inject
from flask import request
from marshmallow.experimental.context import Context

from kanwoo import AppContainer
from kanwoo.collection.entities import CollectionScope
from kanwoo.collection.services import ProfileCollectionService
from kanwoo.profile.middleware import profile_required
from kanwoo.profile.schemas import ProfileCollectionSchema
from kanwoo.profile.services import ProfilePublicService
from kanwoo.utils import respond


@profile_required()
@inject
def get_profile_collections_handler(
    current_profile,
    profile_slug,
    profile_collection_service: ProfileCollectionService = Provide[AppContainer.collection_container.profile_collection_service],
    profile_service: ProfilePublicService = Provide[AppContainer.profile_container.profile_public_service],
):
    profile = profile_service.get_profile_by_slug(profile_slug)
    scope = (
        CollectionScope.CREATOR
        if request.args.get("scope", "all") == "creator"
        else CollectionScope.ALL
    )
    collections = profile_collection_service.get(current_profile, profile, scope=scope)
    with Context({"manga_slug": request.args.get("from_manga")}):
        return respond(data=ProfileCollectionSchema(many=True).dump(collections))
