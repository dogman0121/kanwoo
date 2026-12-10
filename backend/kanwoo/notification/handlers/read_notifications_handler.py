from dependency_injector.wiring import Provide, inject

from kanwoo import AppContainer, current_profile
from kanwoo.middleware import require_profile
from kanwoo.utils import respond

from ..services import NotificationService


@require_profile()
@inject
def read_notifications_handler(
    notification_service: NotificationService = Provide[AppContainer.notification_container.notification_service],
):
    notification_service.read(current_profile)
    return respond(data={"success": True})
