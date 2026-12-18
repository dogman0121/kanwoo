from flask import Blueprint

from .handlers import (
    check_profile_slug_handler,
    create_profile_handler,
    get_current_profile_handler,
    get_notification_settings_handler,
    get_profile_collections_handler,
    get_profile_handler,
    get_profile_manga_handler,
    get_profile_permissions_handler,
    get_profile_posts_handler,
    get_profile_translations_handler,
    get_user_profiles_handler,
    select_profile_handler,
    update_notification_settings_handler,
    update_profile_handler,
    update_profile_permissions_handler,
)

bp = Blueprint('profiles', __name__, url_prefix='/profiles')

bp.add_url_rule('', view_func=get_user_profiles_handler, strict_slashes=False, methods=['GET'])
bp.add_url_rule('/me', view_func=get_current_profile_handler, methods=['GET'])
bp.add_url_rule('/me', view_func=update_profile_handler, methods=['PUT'])
bp.add_url_rule('/me/settings/notifications', view_func=get_notification_settings_handler, methods=['GET'])
bp.add_url_rule('/me/settings/notifications', view_func=update_notification_settings_handler, methods=['PATCH'])
bp.add_url_rule('/selected', view_func=select_profile_handler, methods=['PUT'])
bp.add_url_rule('', view_func=create_profile_handler, strict_slashes=False, methods=['POST'])
bp.add_url_rule('/<profile_slug>', view_func=get_profile_handler, strict_slashes=False, methods=['GET'])
bp.add_url_rule('/<profile_slug>/permissions', view_func=get_profile_permissions_handler, strict_slashes=False, methods=['GET'])
bp.add_url_rule('/<slug>/permissions', view_func=update_profile_permissions_handler, methods=['PUT'])
bp.add_url_rule('/<profile_slug>/manga', view_func=get_profile_manga_handler, methods=['GET'])
bp.add_url_rule('/check_slug', view_func=check_profile_slug_handler, methods=['GET'])
bp.add_url_rule('/<profile_slug>/translations', view_func=get_profile_translations_handler, methods=['GET'])
bp.add_url_rule('/<profile_slug>/collections', view_func=get_profile_collections_handler, methods=['GET'])
bp.add_url_rule('/<profile_slug>/posts', view_func=get_profile_posts_handler, methods=['GET'])
