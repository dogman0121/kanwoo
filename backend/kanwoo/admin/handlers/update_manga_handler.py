from flask import request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.utils import respond
from kanwoo.admin.middleware import moderator_required
from kanwoo.admin.schemas import GetAdminMangaSchema
from kanwoo.admin.services import AdminMangaService
from kanwoo.admin.utils import convert_manga_update_form_into_update_dto


@moderator_required
@inject
def update_manga_handler(
    current_profile,
    manga_slug,
    admin_manga_service: AdminMangaService = Provide[AppContainer.admin_container.admin_manga_service],
):
    data = convert_manga_update_form_into_update_dto(request.form, request.files)
    manga = admin_manga_service.update_manga(current_profile, manga_slug, data)
    return respond(data=GetAdminMangaSchema().dump(manga))
