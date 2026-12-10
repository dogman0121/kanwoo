from kanwoo.exceptions import ApiForbidden

class NotificationDeleteNotAllowed(ApiForbidden):
    error = "notification_delete_not_allowed"
