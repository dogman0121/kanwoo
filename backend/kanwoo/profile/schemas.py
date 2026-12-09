from marshmallow import Schema, fields, ValidationError
from marshmallow.experimental.context import Context

from kanwoo.schemas import File, Json
from kanwoo.user.schemas import UserSchema
import enum

PROFILE_AVATAR_MAX_SIZE = 4 * 1024 * 1024
PROFILE_AVATAR_ALLOWED_EXTENSIONS = ['.jpeg', '.jpg', '.png', '.webp']
PROFILE_AVATAR_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']


def validate_profile_name(name):
    if not name.strip() or len(name) > 32:
        raise ValidationError("Profile name must contain 1 to 32 characters and not be blank")

class ProfileLinkSchema(Schema):
    name = fields.Str(required=True)
    link = fields.Str(required=True)

class ProfileCreateSchema(Schema):
    avatar = File(
        max_file_size=PROFILE_AVATAR_MAX_SIZE, 
        allowed_file_types=PROFILE_AVATAR_ALLOWED_TYPES, 
        allowed_file_ext=PROFILE_AVATAR_ALLOWED_EXTENSIONS,
        allow_none=True
    )
    name = fields.String(required=True, validate=validate_profile_name)
    slug = fields.String(load_default=None, allow_none=True)

class AvatarAction(enum.Enum):
    KEEP = "keep"
    REMOVE = "remove"
    UPDATE = "update"

class ProfileLinkSchema(Schema):
    name = fields.String()
    link = fields.String()

class GetProfileSchema(Schema):
    id = fields.Integer(required=True)
    slug = fields.String()
    name = fields.String()
    about = fields.String()
    links = fields.List(fields.Nested(ProfileLinkSchema))
    avatar = fields.String()
    creator = fields.Nested(UserSchema)
    created_at = fields.DateTime()


class GetProfilePermissionsSchema(Schema):
    edit = fields.Boolean()
    delete = fields.Boolean()


class ProfileReadingProgressSchema(Schema):
    chapter = fields.Nested("ChapterSchemaMini")
    manga = fields.Nested("MangaSchema")
    page = fields.Integer()
    updated_at = fields.DateTime()


class ProfileCollectionSchema(Schema):
    id = fields.Integer()
    name = fields.String()
    privacy = fields.Nested("PrivacySchema")
    manga_count = fields.Integer()
    contain_manga = fields.Method("get_contain_manga")
    created_at = fields.DateTime()
    creator = fields.Nested("GetProfileSchema")

    def get_contain_manga(self, obj):
        manga_slug = Context.get()['manga_slug']

        if manga_slug:
            return obj.contain_manga(manga_slug)
        
        return None

class CurrentProfileSchema(GetProfileSchema):
    role = fields.Integer()
    unread_notifications_count = fields.Integer()
