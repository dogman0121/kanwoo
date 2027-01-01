from flask import request, Blueprint
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.logs import log_runtime
from kanwoo.utils import respond
from kanwoo.profile.middleware import profile_required
from kanwoo.report.dto import ReportCreateDTO
from kanwoo.report.schemas import ReportCreateSchema
from kanwoo.report.services import ReportService

from .permissions import MangaPolicy
from .schemas import (
    GetMangaSchemaFull,
    GetMangaPermissionSchema, 
    CreateMangaSuggestionSchema,
    GetMangaSuggestionSchema,
)
from .exceptions import MangaNotFoundException, MangaDeleteNotAllowedException
from .services import MangaCRUDService, MangaPublicService, MangaSuggestionService
from .dto import MangaSuggestionCreateDTO

from .handlers import (
    get_manga_list_handler,
    get_manga_handler,
    get_manga_metadata_handler,
    add_view_handler
)

bp = Blueprint('manga', __name__, url_prefix='/manga')

bp.add_url_rule("", methods=["GET"], strict_slashes=False, view_func=get_manga_list_handler)
bp.add_url_rule("/<manga_slug>", methods=["GET"], view_func=get_manga_handler)
bp.add_url_rule("/<manga_slug>/metadata", methods=["GET"], view_func=get_manga_metadata_handler)
bp.add_url_rule("/<manga_slug>/views", methods=["POST"], view_func=add_view_handler)

@bp.route("/<manga_slug>", methods=["DELETE"])
@profile_required()
@inject
def delete_manga_route(
    current_profile, 
    manga_slug,
    manga_public_service: MangaPublicService = Provide[AppContainer.manga_container.manga_public_service],
    manga_crud_service: MangaCRUDService = Provide[AppContainer.manga_container.manga_crud_service],
    manga_policy: MangaPolicy = Provide[AppContainer.manga_container.manga_policy],
):
    manga = manga_public_service.get_manga_by_slug_for_actor(current_profile, manga_slug, by_link=True)

    if not manga_policy.can_delete(current_profile, manga):
        raise MangaDeleteNotAllowedException()
    manga_crud_service.delete(manga)

    return respond(data={"success": True})

@bp.route("/<manga_slug>/permissions", methods=["GET"])
@profile_required(optional=True)
@inject
def get_manga_permissions_route(
    current_profile, 
    manga_slug,
    manga_policy: MangaPolicy = Provide[AppContainer.manga_container.manga_policy],
    manga_public_service: MangaPublicService = Provide[AppContainer.manga_container.manga_public_service]
):
    manga = manga_public_service.get_manga_by_slug_for_actor(current_profile, manga_slug)

    permission_schema = GetMangaPermissionSchema()

    return respond(data=permission_schema.load({
        "edit": manga_policy.can_edit(current_profile, manga),
        "view": manga_policy.can_view(current_profile, manga)
    }))


@bp.route("/<manga_slug>/reports", methods=["POST"])
@profile_required(optional=True)
@inject
def create_report_route(
    current_profile,
    manga_slug,
    manga_public_service: MangaPublicService = Provide[AppContainer.manga_container.manga_public_service],
    report_service: ReportService = Provide[AppContainer.report_container.report_service]
):
    manga = manga_public_service.get_manga_by_slug_for_actor(current_profile, manga_slug)
    
    report_data = ReportCreateSchema().load(request.json)

    report_dto = ReportCreateDTO(
        type_id=report_data.get("type"),
        comment=report_data.get("comment")
    )

    report_service.user_create_manga_report(current_profile, manga, report_dto)

    return respond(data={"success": True})

@bp.route("/suggestions", methods=["POST"])
@profile_required(optional=True)
@inject
def suggest_manga_route(
    current_profile,
    manga_suggestion_service: MangaSuggestionService = Provide[AppContainer.manga_container.manga_suggestion_service]
):
    create_data = CreateMangaSuggestionSchema().load(request.json)

    create_dto = MangaSuggestionCreateDTO(
        name=create_data.get("name"),
        comment=create_data.get("message"),
        link=create_data.get("link"),
        creator_id=current_profile.id if current_profile else None
    )

    suggestion = manga_suggestion_service.create_suggestion(current_profile, create_dto)

    return respond(data=GetMangaSuggestionSchema().dump(suggestion))

@bp.route("/check_slug", methods=["GET"])
@inject
def check_slug_route(
    manga_crud_service: MangaCRUDService = Provide[AppContainer.manga_container.manga_crud_service]
):
    slug = request.args.get("slug")

    try:
        manga_crud_service.get(slug=slug, system=True)

        return respond(data={"available": False})
    except MangaNotFoundException:
        return respond(data={"available": True})
