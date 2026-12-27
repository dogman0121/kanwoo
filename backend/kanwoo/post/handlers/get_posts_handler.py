from dependency_injector.wiring import Provide, inject
from flask import request

from kanwoo import AppContainer, current_profile, respond
from kanwoo.middleware import load_profile
from kanwoo.post.schemas import PostSchema, PostContextSchema, PostListSchema
from kanwoo.post.services import PostPublicService, PostContextService


@load_profile()
@inject
def get_posts_handler(
    post_service: PostPublicService = Provide[AppContainer.post_container.post_public_service],
    context_service: PostContextService = Provide[AppContainer.post_container.post_context_service],
):
    params = PostListSchema.from_query(request.args)
    posts, new_cursor, has_more, total_count = post_service.get_posts(current_profile, **params)
    return respond(
        data=PostSchema(many=True).dump(posts),
        context=PostContextSchema(many=True).dump(context_service.get_many(current_profile, posts)),
        cursor=new_cursor, has_more=has_more, limit=params["limit"], metadata={"total_count": total_count},
    )
