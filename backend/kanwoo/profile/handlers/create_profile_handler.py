from dependency_injector.wiring import Provide, inject
from flask import request

from kanwoo import AppContainer
from kanwoo.auth.middleware import login_required
from kanwoo.profile.dto import CreateProfileDTO
from kanwoo.profile.schemas import GetProfileSchema, ProfileCreateSchema
from kanwoo.profile.services import ProfileAuthService
from kanwoo.utils import respond


@login_required()
@inject
def create_profile_handler(
    current_user,
    profile_auth_service: ProfileAuthService = Provide[AppContainer.profile_container.profile_auth_service],
):
    data = ProfileCreateSchema().load({
        "name": request.form.get("name"),
        "slug": request.form.get("slug"),
        "avatar": request.files.get("avatar"),
    })
    dto = CreateProfileDTO(
        slug=data["slug"] or data["name"],
        name=data["name"],
        about=data.get("about"),
        avatar=data.get("avatar"),
        owner_id=current_user.id,
        creator_id=None,
    )
    profile = profile_auth_service.user_create_profile(current_user, dto)
    return respond(data=GetProfileSchema().dump(profile))
