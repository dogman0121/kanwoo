from dependency_injector.wiring import Provide, inject
from flask import request

from kanwoo import AppContainer, current_profile, respond
from kanwoo.middleware import require_profile
from kanwoo.post.schemas import PostSchema, PostContextSchema, PostVoteSchema
from kanwoo.post.services import PostPublicService, PostContextService


@require_profile()
@inject
def vote_post_handler(
    post_id,
    post_service: PostPublicService = Provide[AppContainer.post_container.post_public_service],
    context_service: PostContextService = Provide[AppContainer.post_container.post_context_service],
):
    data = PostVoteSchema().load(request.get_json())
    post = post_service.get_post(current_profile, post_id)
    post = post_service.set_vote(current_profile, post, data["vote"])
    return respond(data=PostSchema().dump(post), context=PostContextSchema().dump(context_service.get(current_profile, post)))
