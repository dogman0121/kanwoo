from flask import jsonify, current_app
from kanwoo.schemas import ErrorSchema

def respond(
    data=None, 
    error=None, 
    detail=None, 
    context=None,
    permission=None,
    metadata=None, 
    status_code=200,
    page=None,
    per_page=None,
    cursor=None,
    limit=None,
    total_count=None,
    has_more=None
):
    response_dict = {}

    if error:
        response_dict["error"] = ErrorSchema().dump({
            "code": error,
            "detail": detail,
        })
    else:
        response_dict["data"] = data
        response_dict["context"] = context
        response_dict["metadata"] = metadata
        response_dict["permission"] = permission

        if page is not None:
            response_dict["pagination"] = {
                "page": page,
                "per_page": per_page,
                "total_count": total_count
            }
        elif has_more is not None:
            response_dict["pagination"] = {
                "cursor": cursor,
                "limit": limit,
                "has_more": has_more
            }


    response = jsonify(response_dict)

    response.status_code = status_code

    return response
