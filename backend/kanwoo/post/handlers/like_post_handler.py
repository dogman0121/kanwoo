from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer, current_profile, respond
from kanwoo.middleware import require_profile
from kanwoo.post.schemas import PostSchema, PostContextSchema
from kanwoo.post.services import PostPublicService, PostContextService


def _set_like(post_id, liked, post_service, context_service):
    post = post_service.get_post(current_profile, post_id)
    post = post_service.set_like(current_profile, post, liked)
    return respond(data=PostSchema().dump(post), context=PostContextSchema().dump(context_service.get(current_profile, post)))


@require_profile()
@inject
def like_post_handler(
    post_id,
    post_service: PostPublicService = Provide[AppContainer.post_container.post_public_service],
    context_service: PostContextService = Provide[AppContainer.post_container.post_context_service],
):
    return _set_like(post_id, True, post_service, context_service)


@require_profile()
@inject
def unlike_post_handler(
    post_id,
    post_service: PostPublicService = Provide[AppContainer.post_container.post_public_service],
    context_service: PostContextService = Provide[AppContainer.post_container.post_context_service],
):
    return _set_like(post_id, False, post_service, context_service)
