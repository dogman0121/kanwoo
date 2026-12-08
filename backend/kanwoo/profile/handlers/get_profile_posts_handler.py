from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer
from kanwoo.middleware import pagination
from kanwoo.post.schemas import PostSchema
from kanwoo.post.services import PostService
from kanwoo.profile.middleware import profile_required
from kanwoo.profile.services import ProfilePublicService
from kanwoo.utils import respond


@profile_required(optional=True)
@pagination
@inject
def get_profile_posts_handler(
    current_profile,
    profile_slug,
    profile_service: ProfilePublicService = Provide[AppContainer.profile_container.profile_public_service],
    post_service: PostService = Provide[AppContainer.post_container.post_service],
    cursor=None,
    limit=10,
):
    profile = profile_service.get_profile_by_slug(profile_slug)
    posts, total_count, new_cursor = post_service.user_get_profile_posts(
        profile, current_profile, cursor, limit,
    )
    return respond(
        data=PostSchema(many=True).dump(posts),
        total_count=total_count,
        cursor=new_cursor,
    )
