from flask import request
from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer, current_profile
from kanwoo.middleware import load_profile
from kanwoo.utils import respond
from kanwoo.home.services import HomeService
from kanwoo.home.schemas import GetHomeBlockSchema, GetHomeBlocksListSchema

@load_profile(csrf_protect=False)
@inject
def get_home_blocks_list_handler(
    home_service: HomeService = Provide[AppContainer.home_container.home_service]
):
    blocks_hash = GetHomeBlocksListSchema().load(request.json).get("blocks_hash")

    data = []
    for b_hash in blocks_hash:
        type_, block_data = home_service.user_get_block_by_hash(current_profile, b_hash)
        data.append((type_, block_data))

    return respond(data=GetHomeBlockSchema(many=True).dump(data))