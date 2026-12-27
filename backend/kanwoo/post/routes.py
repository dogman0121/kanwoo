from flask import Blueprint

from .handlers import (
    get_posts_handler, get_post_handler, create_post_handler, delete_post_handler,
    like_post_handler, unlike_post_handler, vote_post_handler,
)

bp = Blueprint("posts", __name__, url_prefix="/posts")
bp.add_url_rule("", methods=["GET"], strict_slashes=False, view_func=get_posts_handler)
bp.add_url_rule("", methods=["POST"], strict_slashes=False, view_func=create_post_handler)
bp.add_url_rule("/<int:post_id>", methods=["GET"], view_func=get_post_handler)
bp.add_url_rule("/<int:post_id>", methods=["DELETE"], view_func=delete_post_handler)
bp.add_url_rule("/<int:post_id>/likes", methods=["PUT"], view_func=like_post_handler)
bp.add_url_rule("/<int:post_id>/likes", methods=["DELETE"], view_func=unlike_post_handler)
bp.add_url_rule("/<int:post_id>/votes", methods=["PATCH"], view_func=vote_post_handler)
