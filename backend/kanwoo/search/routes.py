from flask import jsonify, request, Blueprint, Request
from dependency_injector.wiring import inject, Provide

from kanwoo import AppContainer
from kanwoo.middleware import pagination
from kanwoo.utils import respond
from kanwoo.profile.middleware import profile_required
from kanwoo.manga.schemas import GetMangaSchemaMini
from kanwoo.exceptions import ApiBadRequest

from .services import SearchService
from .dto import SearchMangaDTO


bp = Blueprint('search', __name__)

def parse_manga_filters(flask_request: Request):
    topic = flask_request.args.get('topic')
    query = flask_request.args.get('query', type=str)
    types = flask_request.args.getlist("type", type=int)
    genres = flask_request.args.getlist("genre", type=int)
    statuses = flask_request.args.getlist("status", type=int)
    adults = flask_request.args.getlist("adult", type=int)
    year_from = flask_request.args.get("year_from", type=int)
    year_to = flask_request.args.get("year_to", type=int)


    return SearchMangaDTO(
        query=query,
        topic=topic,
        genres=genres if genres else None,
        types=types if types else None,
        adults=adults if adults else None,
        statuses=statuses if statuses else None,
        year_from=year_from,
        year_to=year_to
    )

@bp.route('', methods=['GET'], strict_slashes=False)
@pagination
@inject
def search_route(
    search_service: SearchService = Provide[AppContainer.search_container.search_service],
    page=1,
    per_page=20
):
    section = request.args.get('section', 'manga', type=str)
    
    if section == "manga":
        search_filters_dto = parse_manga_filters(request)

        search_results, total_count = search_service.search_manga(
            search_filters_dto, page, per_page
        )

        results = GetMangaSchemaMini().dump(search_results, many=True) 
    elif section == "profile":
        total_count = 0
        results = []
    else:
        raise ApiBadRequest(detail={"section": ["There is no section for search."]})
    
    return respond(
        data=results,
        page=page,
        per_page=per_page,
        total_count=total_count
    )