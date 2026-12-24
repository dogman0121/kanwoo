from dependency_injector.wiring import inject, Provide

from kanwoo import respond, AppContainer
from kanwoo.collection.services import CatalogTopicService
from kanwoo.collection.schemas import GetCatalogTopicSchema

@inject
def get_catalog_topics_list_handler(
    catalog_topic_service: CatalogTopicService = Provide[AppContainer.collection_container.catalog_topic_service]
):

    topics = catalog_topic_service.get_list()

    return respond(GetCatalogTopicSchema().dump(topics, many=True))