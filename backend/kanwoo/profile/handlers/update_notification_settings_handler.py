from dependency_injector.wiring import Provide, inject
from flask import request

from kanwoo import AppContainer, current_profile
from kanwoo.middleware import require_profile
from kanwoo.notification.schemas import NotificationSettingsSchema
from kanwoo.profile.dto import NotificationPreferencesDTO
from kanwoo.profile.services import MeService
from kanwoo.utils import respond


@require_profile()
@inject
def update_notification_settings_handler(
    me_service: MeService = Provide[AppContainer.profile_container.me_service],
):
    schema = NotificationSettingsSchema()

    dto = NotificationPreferencesDTO(**schema.load(request.get_json()))
    
    settings = me_service.update_notification_settings(current_profile, dto)
    
    return respond(data=schema.dump(settings))
