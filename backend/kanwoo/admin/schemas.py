from marshmallow import Schema, fields, validate
from kanwoo.schemas import RefAttrSchema

from kanwoo.entities import FileAction, Privacy
from kanwoo.schemas import Json, File
from kanwoo.manga.schemas import (
    MANGA_BACKGROUND_ALLOWED_EXTENSIONS,
    MANGA_BACKGROUND_ALLOWED_TYPES,
    MANGA_BACKGROUND_MAX_SIZE,
    MANGA_POSTER_ALLOWED_EXTENSIONS,
    MANGA_POSTER_ALLOWED_TYPES,
    MANGA_POSTER_MAX_SIZE,
    MANGA_PROMO_BACKGROUND_ALLOWED_EXTENSIONS,
    MANGA_PROMO_BACKGROUND_ALLOWED_TYPES,
    MANGA_PROMO_BACKGROUND_MAX_SIZE,
    MANGA_PROMO_LOGO_ALLOWED_EXTENSIONS,
    MANGA_PROMO_LOGO_ALLOWED_TYPES,
    MANGA_PROMO_LOGO_MAX_SIZE,
    MANGA_PROMO_NAME_ALLOWED_EXTENSIONS,
    MANGA_PROMO_NAME_ALLOWED_TYPES,
    MANGA_PROMO_NAME_MAX_SIZE
)
from kanwoo.moderation.schemas import ModerationStatusTypeSchema


class AdminMainDashboardSchema(Schema):
    manga_reports_count = fields.Integer()
    chapters_reports_count = fields.Integer()
    manga_waiting_moderation_count = fields.Integer()
    chapter_waiting_moderation_count = fields.Integer()
    manga_sugesstions_count = fields.Integer()
    feedback_messages_count = fields.Integer()

class AdminModerationStatusSchema(Schema):
    id = fields.Integer()
    status_type = fields.Nested(ModerationStatusTypeSchema)
    message = fields.String()
    created_at = fields.String()
    creator = fields.Nested("GetProfileSchema")

class AdminChapterSchema(Schema):
    id = fields.Integer()
    name = fields.String()
    chapter = fields.Integer()
    created_at = fields.DateTime()
    creator = fields.Nested("GetProfileSchema")
    privacy = fields.Nested("PrivacySchema")

class AdminMangaCreateSchema(Schema):
    slug = fields.String(allow_none=True)
    name = fields.String(required=True, validate=validate.Regexp(r"\s*\S", error="Name must not be blank."))
    name_translations = Json()
    description = fields.String(allow_none=True)
    status = fields.Integer(allow_none=True)
    type = fields.Integer(allow_none=True)
    adult = fields.Integer(allow_none=True)
    genres = fields.List(fields.Integer())
    year = fields.Integer(allow_none=True)
    privacy = fields.Integer(load_default=Privacy.PRIVATE.value)
    author = fields.Integer(allow_none=True)
    background = File(
        max_file_size=MANGA_BACKGROUND_MAX_SIZE, 
        allowed_file_types=MANGA_BACKGROUND_ALLOWED_TYPES, 
        allowed_file_ext=MANGA_BACKGROUND_ALLOWED_EXTENSIONS,
        allow_none=True
    )
    poster = File(
        max_file_size=MANGA_POSTER_MAX_SIZE, 
        allowed_file_types=MANGA_POSTER_ALLOWED_TYPES, 
        allowed_file_ext=MANGA_POSTER_ALLOWED_EXTENSIONS,
        allow_none=True,
    )
    promo_name = File(
        max_file_size=MANGA_PROMO_NAME_MAX_SIZE, 
        allowed_file_types=MANGA_PROMO_NAME_ALLOWED_TYPES, 
        allowed_file_ext=MANGA_PROMO_NAME_ALLOWED_EXTENSIONS,
        allow_none=True
    )
    promo_logo = File(
        max_file_size=MANGA_PROMO_LOGO_MAX_SIZE, 
        allowed_file_types=MANGA_PROMO_LOGO_ALLOWED_TYPES, 
        allowed_file_ext=MANGA_PROMO_LOGO_ALLOWED_EXTENSIONS,
        allow_none=True
    )
    promo_background = File(
        max_file_size=MANGA_PROMO_BACKGROUND_MAX_SIZE, 
        allowed_file_types=MANGA_PROMO_BACKGROUND_ALLOWED_TYPES, 
        allowed_file_ext=MANGA_PROMO_BACKGROUND_ALLOWED_EXTENSIONS,
        allow_none=True
    )

class AdminMangaUpdateSchema(Schema):
    slug = fields.String(required=True, validate=validate.Length(min=1))
    name = fields.String(required=True, validate=validate.Length(min=1))
    name_translations = Json()
    description = fields.String(allow_none=True)
    status = fields.Integer(allow_none=True)
    type = fields.Integer(allow_none=True)
    adult = fields.Integer(allow_none=True)
    genres = fields.List(fields.Integer())
    year = fields.Integer(allow_none=True)
    privacy = fields.Integer(required=True)
    author = fields.Integer(allow_none=True)
    background = File(
        max_file_size=MANGA_BACKGROUND_MAX_SIZE, 
        allowed_file_types=MANGA_BACKGROUND_ALLOWED_TYPES, 
        allowed_file_ext=MANGA_BACKGROUND_ALLOWED_EXTENSIONS,
        allow_none=True
    )
    poster = File(
        max_file_size=MANGA_POSTER_MAX_SIZE, 
        allowed_file_types=MANGA_POSTER_ALLOWED_TYPES, 
        allowed_file_ext=MANGA_POSTER_ALLOWED_EXTENSIONS,
        allow_none=True
    )
    promo_name = File(
        max_file_size=MANGA_PROMO_NAME_MAX_SIZE, 
        allowed_file_types=MANGA_PROMO_NAME_ALLOWED_TYPES, 
        allowed_file_ext=MANGA_PROMO_NAME_ALLOWED_EXTENSIONS,
        allow_none=True
    )
    promo_logo = File(
        max_file_size=MANGA_PROMO_LOGO_MAX_SIZE, 
        allowed_file_types=MANGA_PROMO_LOGO_ALLOWED_TYPES, 
        allowed_file_ext=MANGA_PROMO_LOGO_ALLOWED_EXTENSIONS,
        allow_none=True
    )
    promo_background = File(
        max_file_size=MANGA_PROMO_BACKGROUND_MAX_SIZE, 
        allowed_file_types=MANGA_PROMO_BACKGROUND_ALLOWED_TYPES, 
        allowed_file_ext=MANGA_PROMO_BACKGROUND_ALLOWED_EXTENSIONS,
        allow_none=True
    )
    background_action = fields.Enum(FileAction, by_value=True)
    poster_action = fields.Enum(FileAction, by_value=True)
    promo_name_action = fields.Enum(FileAction, by_value=True)
    promo_logo_action = fields.Enum(FileAction, by_value=True)
    promo_background_action = fields.Enum(FileAction, by_value=True)

class GetAdminMangaSchema(Schema):
    id = fields.Integer(required=True)
    slug = fields.String(required=True)
    name = fields.String(required=True)
    name_translations = fields.List(fields.Nested("GetMangaNameTranslationsSchema"))
    description = fields.String()
    status = fields.Nested("GetMangaStatusSchema")
    type = fields.Nested("GetMangaTypeSchema")
    adult = fields.Nested("GetMangaAdultSchema")
    genres = fields.List(fields.Nested("GetMangaGenreSchema"))
    privacy = fields.Nested("PrivacySchema")
    year = fields.Integer()
    views = fields.Integer()
    poster = fields.Nested("GetMangaPosterSchema")
    background = fields.String()
    promo_name = fields.String()
    promo_logo = fields.String()
    promo_background = fields.String()
    creator = fields.Nested("GetProfileSchema")
    author = fields.Nested("GetProfileSchema")
    created_at = fields.DateTime()
    moderation_status = fields.Nested(AdminModerationStatusSchema)
    moderation_history = fields.List(fields.Nested(AdminModerationStatusSchema))
    

class AdminAddModerationStatusSchema(Schema):
    status_type = fields.Integer()
    message = fields.String()


class AdminFeedbackSchema(Schema):
    id = fields.Integer()
    message = fields.String()
    created_at = fields.String()
    resolved_at = fields.String()
    creator = fields.Nested("GetProfileSchema")
    resolver = fields.Nested("GetProfileSchema")

class AdminMangaReportSchema(Schema):
    id = fields.Integer()
    message = fields.String()
    created_at = fields.String()
    resolved_at = fields.String()
    creator = fields.Nested("GetProfileSchema")
    resolver = fields.Nested("GetProfileSchema")
    manga = fields.Nested(GetAdminMangaSchema)

class AdminChapterReportSchema(Schema):
    id = fields.Integer()
    message = fields.String()
    created_at = fields.String()
    resolved_at = fields.String()
    creator = fields.Nested("GetProfileSchema")
    resolver = fields.Nested("GetProfileSchema")
    chapter = fields.Nested(GetAdminMangaSchema)

class AdminMangaSuggestionSchema(Schema):
    id = fields.Integer()
    name = fields.String()
    comment = fields.String()
    link = fields.String()
    created_at = fields.DateTime()
    resolved_at = fields.DateTime()
    creator = fields.Nested("GetProfileSchema")
    resolver = fields.Nested("GetProfileSchema")

class AdminProfileSchema(Schema):
    id = fields.Integer(required=True)
    slug = fields.String()
    name = fields.String()
    about = fields.String()
    links = fields.List(fields.Nested("ProfileLinkSchema"))
    avatar = fields.String()
    creator = fields.Nested("UserSchema")
    created_at = fields.DateTime()