from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer, current_profile
from kanwoo.middleware import require_profile
from kanwoo.notification.schemas import NotificationSettingsSchema
from kanwoo.profile.services import MeService
from kanwoo.utils import respond


@require_profile()
@inject
def get_notification_settings_handler(
    me_service: MeService = Provide[AppContainer.profile_container.me_service],
):
    settings = me_service.get_notification_settings(current_profile)
    return respond(data=NotificationSettingsSchema().dump(settings))
