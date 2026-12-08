from flask import g
from flask_jwt_extended import current_user as jwt_current_user
from werkzeug.local import LocalProxy


def get_current_user():
    if "current_user" in g:
        return g.current_user
    return jwt_current_user._get_current_object()


current_user = LocalProxy(get_current_user)
