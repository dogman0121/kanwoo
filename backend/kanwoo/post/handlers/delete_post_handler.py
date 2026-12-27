from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer, current_profile, respond
from kanwoo.middleware import require_profile
from kanwoo.post.services import PostPublicService


@require_profile()
@inject
def delete_post_handler(
    post_id,
    post_service: PostPublicService = Provide[AppContainer.post_container.post_public_service],
):
    post_service.delete(current_profile, post_service.get_post(current_profile, post_id))
    return respond(data={"success": True})
