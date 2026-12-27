from dependency_injector.wiring import Provide, inject
from flask import request

from kanwoo import AppContainer, current_profile, respond
from kanwoo.middleware import require_profile
from kanwoo.post.dto import PostCreateDTO
from kanwoo.post.schemas import PostCreateSchema, PostSchema, PostContextSchema
from kanwoo.post.services import PostPublicService, PostContextService


@require_profile()
@inject
def create_post_handler(
    post_service: PostPublicService = Provide[AppContainer.post_container.post_public_service],
    context_service: PostContextService = Provide[AppContainer.post_container.post_context_service],
):
    data = PostCreateSchema().load(request.get_json() if request.is_json else request.form)
    post = post_service.create(current_profile, PostCreateDTO(**data))
    return respond(
        data=PostSchema().dump(post), context=PostContextSchema().dump(context_service.get(current_profile, post)),
        status_code=201,
    )
