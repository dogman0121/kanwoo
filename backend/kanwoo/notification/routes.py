from flask import Blueprint

from .handlers import (
    delete_notifications_handler,
    get_notifications_handler,
    read_notifications_handler,
)


bp = Blueprint("notifications", __name__, url_prefix="/notifications")

bp.add_url_rule("", view_func=get_notifications_handler, strict_slashes=False, methods=["GET"])
bp.add_url_rule("", view_func=delete_notifications_handler, strict_slashes=False, methods=["DELETE"])
bp.add_url_rule("/read", view_func=read_notifications_handler, methods=["POST"])
