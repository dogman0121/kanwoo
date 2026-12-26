from marshmallow import Schema, ValidationError, fields, validate, validates_schema

from .entity import NotificationDeleteModeEnum
from .dto import CommentRepliedNotificationDetail, ProfileSubscribedNotificationDetail


class NotificationSettingsSchema(Schema):
    profile_id = fields.Integer(required=True, strict=True)
    profile_new_subscriptions = fields.Boolean(dump_default=True)
    translation_new_chapters = fields.Boolean(dump_default=True)
    comment_replies = fields.Boolean(dump_default=True)
    comment_likes = fields.Boolean(dump_default=True)


class NotificationReplySchema(Schema):
    id = fields.Integer()
    text = fields.String()
    creator_id = fields.Integer()


class CommentRepliedNotificationDetailSchema(Schema):
    reply = fields.Nested(NotificationReplySchema, allow_none=True)


class ProfileSubscribedNotificationDetailSchema(Schema):
    subscriber = fields.Nested(
        'GetProfileSchema',
        only=('id', 'slug', 'name', 'avatar'),
        allow_none=True,
    )


class NotificationSchema(Schema):
    id = fields.Integer()
    type_id = fields.Integer()
    detail = fields.Method('dump_detail')
    created_at = fields.DateTime()
    read_at = fields.DateTime(allow_none=True)

    def dump_detail(self, notification):
        if isinstance(notification.detail, CommentRepliedNotificationDetail):
            return CommentRepliedNotificationDetailSchema().dump(notification.detail)
        if isinstance(notification.detail, ProfileSubscribedNotificationDetail):
            return ProfileSubscribedNotificationDetailSchema().dump(notification.detail)
        return notification.detail


class NotificationListSchema(Schema):
    page = fields.Integer(load_default=1, validate=validate.Range(min=1))
    per_page = fields.Integer(load_default=20, validate=validate.Range(min=1, max=100))


class NotificationDeleteSchema(Schema):
    mode = fields.Enum(NotificationDeleteModeEnum, by_value=True, required=True)
    notifications = fields.List(
        fields.Integer(validate=validate.Range(min=1)), load_default=list,
    )

    @validates_schema
    def validate_selected(self, data, **kwargs):
        if data["mode"] == NotificationDeleteModeEnum.SELECTED and not data["notifications"]:
            raise ValidationError("Select at least one notification.", "notifications")
