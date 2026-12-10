from dependency_injector.wiring import Provide, inject
from flask import request

from kanwoo import AppContainer, current_profile
from kanwoo.middleware import require_profile
from kanwoo.utils import respond

from ..schemas import NotificationDeleteSchema
from ..services import NotificationService


@require_profile()
@inject
def delete_notifications_handler(
    notification_service: NotificationService = Provide[AppContainer.notification_container.notification_service],
):
    data = NotificationDeleteSchema().load(request.get_json())
    notification_service.delete(
        current_profile,
        mode=data["mode"],
        notifications_ids=data["notifications"],
    )
    return respond(data={"success": True})
