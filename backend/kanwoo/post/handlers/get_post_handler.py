from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer, current_profile, respond
from kanwoo.middleware import load_profile
from kanwoo.post.schemas import PostSchema, PostContextSchema
from kanwoo.post.services import PostPublicService, PostContextService


@load_profile()
@inject
def get_post_handler(
    post_id,
    post_service: PostPublicService = Provide[AppContainer.post_container.post_public_service],
    context_service: PostContextService = Provide[AppContainer.post_container.post_context_service],
):
    post = post_service.get_post(current_profile, post_id)
    return respond(data=PostSchema().dump(post), context=PostContextSchema().dump(context_service.get(current_profile, post)))
