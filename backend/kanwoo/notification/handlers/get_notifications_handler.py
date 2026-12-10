from dependency_injector.wiring import Provide, inject
from flask import request

from kanwoo import AppContainer, current_profile
from kanwoo.middleware import require_profile
from kanwoo.utils import respond

from ..schemas import NotificationListSchema, NotificationSchema
from ..services import NotificationService


@require_profile()
@inject
def get_notifications_handler(
    notification_service: NotificationService = Provide[AppContainer.notification_container.notification_service],
):
    pagination = NotificationListSchema().load(request.args)
    notifications, total_count = notification_service.get(current_profile, **pagination)
    return respond(
        data=NotificationSchema(many=True).dump(notifications),
        total_count=total_count,
        **pagination,
    )
