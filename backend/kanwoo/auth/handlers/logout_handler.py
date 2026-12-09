from flask_jwt_extended import unset_jwt_cookies

from kanwoo.utils import respond


def logout_handler():
    response = respond(data={"success": True})

    unset_jwt_cookies(response)
    
    return response
