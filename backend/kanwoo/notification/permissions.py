class NotificationPolicy:
    @staticmethod
    def can_delete(actor, notifications):
        return all(notification.recipient_id == actor.id for notification in notifications)
