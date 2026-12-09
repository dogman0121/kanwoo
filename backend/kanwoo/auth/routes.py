from flask import Blueprint

from kanwoo import limiter
from .handlers.login_handler import login_handler
from .handlers.register_handler import register_handler
from .handlers.get_register_otp_handler import get_register_otp_handler
from .handlers.get_reset_password_otp_handler import get_reset_password_otp_handler
from .handlers.get_reset_password_token_handler import get_reset_password_token_handler
from .handlers.reset_password_handler import reset_password_handler
from .handlers.login_with_yandex_handler import login_with_yandex_handler
from .handlers.refresh_token_handler import refresh_token_handler
from .handlers.logout_handler import logout_handler
from .handlers.change_password_handler import change_password_handler


bp = Blueprint("auth", __name__, url_prefix="/auth")

bp.add_url_rule("/login", view_func=limiter.limit("5 per minute")(login_handler), methods=["POST"])
bp.add_url_rule("/register/code", view_func=limiter.limit("5 per minute")(get_register_otp_handler), methods=["GET"])
bp.add_url_rule("/register/confirm", view_func=limiter.limit("10 per minute")(register_handler), methods=["POST"])
bp.add_url_rule("/reset-password/code", view_func=limiter.limit("5 per minute")(get_reset_password_otp_handler), methods=["POST"])
bp.add_url_rule("/reset-password/verify", view_func=limiter.limit("5 per minute")(get_reset_password_token_handler), methods=["POST"])
bp.add_url_rule("/reset-password/confirm", view_func=limiter.limit("5 per minute")(reset_password_handler), methods=["POST"])
bp.add_url_rule("/login/oauth/yandex", view_func=login_with_yandex_handler, methods=["POST"])
bp.add_url_rule("/refresh", view_func=limiter.limit("20 per minute")(refresh_token_handler), methods=["POST"])
bp.add_url_rule("/logout", view_func=logout_handler, methods=["POST"])
bp.add_url_rule("/change-password", view_func=change_password_handler, methods=["PUT"])
