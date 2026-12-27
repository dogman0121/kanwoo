from dependency_injector.wiring import Provide, inject
from flask import request

from kanwoo import AppContainer, current_profile
from kanwoo.exceptions import ApiBadRequest
from kanwoo.middleware import require_profile
from kanwoo.profile.dto import EditMeDTO
from kanwoo.profile.schemas import CurrentProfileSchema, ProfileEditSchema, ProfileFilesSchema
from kanwoo.profile.services import MeService
from kanwoo.utils import respond


@require_profile()
@inject
def update_profile_handler(
    me_service: MeService = Provide[AppContainer.profile_container.me_service],
):
    try:
        data = ProfileEditSchema().loads(request.form.get("data", "{}"))
    except ValueError as exc:
        raise ApiBadRequest(error="invalid_profile_data") from exc
    files = ProfileFilesSchema().load(request.files)

    profile = me_service.update_profile(current_profile, EditMeDTO(files=files, **data))

    return respond(data=CurrentProfileSchema().dump(profile))
