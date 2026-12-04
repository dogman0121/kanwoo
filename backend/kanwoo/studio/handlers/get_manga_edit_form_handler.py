from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer, respond
from kanwoo.profile.middleware import profile_required
from kanwoo.studio.schemas import GetStudioMangaInfoFormSchema
from kanwoo.studio.services import StudioMangaService

@profile_required()
@inject
def get_manga_edit_form_handler(
    current_profile, 
    manga_slug,
    studio_manga_service: StudioMangaService = Provide[AppContainer.studio_container.studio_manga_service],
):
    manga = studio_manga_service.get_manga_by_slug(current_profile, manga_slug)

    manga_data, blocked_fields = studio_manga_service.get_manga_edit_form(manga)

    return respond(
        data=GetStudioMangaInfoFormSchema(context={"blocked_fields": blocked_fields}).dump(manga_data),
    )