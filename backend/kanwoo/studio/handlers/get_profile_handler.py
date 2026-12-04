from dependency_injector.wiring import inject, Provide
from flask import request

from kanwoo import AppContainer
from kanwoo.exceptions import ApiBadRequest
from kanwoo.utils import respond
from kanwoo.profile.middleware import profile_required
from kanwoo.studio.schemas import GetStudioProfileSchema, GetStudioProfilePermissionSchema
from kanwoo.studio.services import StudioProfileService


@profile_required()
@inject
def get_profile_handler(
    current_profile,
    profile_slug,
    profile_service: StudioProfileService = Provide[AppContainer.studio_container.studio_profile_service],
):
    profile = profile_service.get_profile_by_slug(current_profile, profile_slug)

    profile_permission = profile_service.get_profile_permission(current_profile, profile)

    return respond(
        data=GetStudioProfileSchema().dump(profile),
        permission=GetStudioProfilePermissionSchema().dump(profile_permission)
    )