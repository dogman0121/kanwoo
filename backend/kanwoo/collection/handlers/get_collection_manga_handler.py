from dependency_injector.wiring import inject, Provide

from kanwoo import db
from kanwoo import AppContainer, current_profile
from kanwoo.utils import respond
from kanwoo.middleware import load_profile
from kanwoo.manga.schemas import GetMangaSchemaMini

from kanwoo.collection.services import CollectionService, CollectionMangaService

@load_profile()
@inject
def get_collection_manga_handler(
    collection_id,
    collection_manga_service: CollectionMangaService = Provide[AppContainer.collection_container.collection_manga_service],
    collection_service: CollectionService = Provide[AppContainer.collection_container.collection_service]
):
    collection = collection_service.get_collection_by_id_from_user(current_profile, collection_id)

    manga_list = collection_manga_service.get(current_profile, collection)

    return respond(data=GetMangaSchemaMini().dump(manga_list, many=True))