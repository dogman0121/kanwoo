import base64
import binascii
import json

from marshmallow import fields, Schema, validate, validates, ValidationError


class PostSchema(Schema):
    id = fields.Integer()
    text = fields.String()
    creator = fields.Nested("GetProfileSchema")
    created_at = fields.DateTime()
    likes_count = fields.Integer()
    dislikes_count = fields.Integer()
    comments_count = fields.Integer()


class PostContextSchema(Schema):
    liked = fields.Boolean()
    vote = fields.Integer(allow_none=True)
    can_delete = fields.Boolean()


class PostVoteSchema(Schema):
    vote = fields.Integer(required=True, strict=True, validate=validate.OneOf([-1, 1]))


class PostCreateSchema(Schema):
    text = fields.String(required=True, validate=validate.Length(min=1, max=5000))

    @validates("text")
    def validate_text(self, value, **kwargs):
        if not value.strip():
            raise ValidationError("Text must not be blank.")


class PostListSchema(Schema):
    limit = fields.Integer(load_default=10, validate=validate.Range(min=1, max=50))
    cursor = fields.Dict(keys=fields.String(), values=fields.Integer(), allow_none=True)

    @validates("cursor")
    def validate_cursor(self, value, **kwargs):
        if value is not None and (set(value) != {"id"} or value["id"] < 1):
            raise ValidationError("Expected a positive post id.")

    @classmethod
    def from_query(cls, query):
        data = {"limit": query.get("limit", "10")}
        if "cursor" in query:
            try:
                data["cursor"] = json.loads(base64.b64decode(query["cursor"], validate=True).decode("utf-8"))
            except (ValueError, UnicodeError, binascii.Error):
                raise ValidationError({"cursor": ["Invalid cursor."]})
        return cls().load(data)
