from marshmallow import Schema, fields, pre_dump
from marshmallow.experimental.context import Context

from kanwoo.schemas import File, Json
from kanwoo.schemas import LanguageSchema, PrivacySchema
from kanwoo.profile.schemas import GetProfileSchema
from kanwoo.entities import FileAction


MANGA_POSTER_MAX_SIZE = 4 * 1024 * 1024
MANGA_POSTER_ALLOWED_EXTENSIONS = ['.jpeg', '.jpg', '.png', '.webp']
MANGA_POSTER_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

MANGA_BACKGROUND_MAX_SIZE = 10 * 1024 * 1024
MANGA_BACKGROUND_ALLOWED_EXTENSIONS = ['.jpeg', '.jpg', '.png', '.webp']
MANGA_BACKGROUND_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

MANGA_PROMO_LOGO_MAX_SIZE = 10 * 1024 * 1024
MANGA_PROMO_LOGO_ALLOWED_EXTENSIONS = ['.jpeg', '.jpg', '.png', '.webp']
MANGA_PROMO_LOGO_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

MANGA_PROMO_NAME_MAX_SIZE = 10 * 1024 * 1024
MANGA_PROMO_NAME_ALLOWED_EXTENSIONS = ['.jpeg', '.jpg', '.png', '.webp']
MANGA_PROMO_NAME_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

MANGA_PROMO_BACKGROUND_MAX_SIZE = 10 * 1024 * 1024
MANGA_PROMO_BACKGROUND_ALLOWED_EXTENSIONS = ['.jpeg', '.jpg', '.png', '.webp']
MANGA_PROMO_BACKGROUND_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp']

class GetMangaTypeSchema(Schema):
    id = fields.Integer(required=True)
    name = fields.String(required=True)

class GetMangaStatusSchema(Schema):
    id = fields.Integer(required=True)
    name = fields.String(required=True)

class GetMangaAdultSchema(Schema):
    id = fields.Integer(required=True)
    name = fields.String(required=True)

class GetMangaGenreSchema(Schema):
    id = fields.Integer(required=True)
    name = fields.String(required=True)

class GetMangaPermissionSchema(Schema):
    edit = fields.Boolean()
    delete = fields.Boolean()
    verify = fields.Boolean()

class GetMangaNameTranslationsSchema(Schema):
    lang = fields.Nested(LanguageSchema)
    name = fields.String()

class GetMangaCreateNameTranslationSchema(Schema):
    lang = fields.Integer(required=True, allow_none=True)
    name = fields.String(required=True)

class GetMangaTranslationSchema(Schema):
    id = fields.Integer()
    name = fields.String()
    created_at = fields.DateTime()
    creator = fields.Nested(GetProfileSchema)
    lang = fields.Nested(LanguageSchema)
    privacy = fields.Nested(PrivacySchema)
    is_official = fields.Boolean()

class GetMangaPosterSchema(Schema):
    thumbnail = fields.String()
    small = fields.String()
    medium = fields.String()
    large = fields.String()
    orig = fields.String()

class GetMangaTranslationSchema(Schema):
    id = fields.Integer()
    created_at = fields.DateTime()
    creator = fields.Nested(GetProfileSchema)

class GetMangaTranslationCreateSchema(Schema):
    name = fields.String()
    privacy = fields.Integer()
    is_official = fields.Boolean()

class GetMangaPermissionSchema(Schema):
    edit = fields.Boolean()
    view = fields.Boolean()

class GetMangaStatsSchema(Schema):
    views = fields.Integer()
    saves = fields.Integer()

class GetMangaSchemaMini(Schema):
    id = fields.Integer(required=True)
    slug = fields.String(required=True)
    name = fields.String(required=True)
    poster = fields.Nested(GetMangaPosterSchema)
    status = fields.Nested(GetMangaStatusSchema)
    type = fields.Nested(GetMangaTypeSchema)
    adult = fields.Nested(GetMangaAdultSchema)
    year = fields.Integer()

class GetMangaSchemaFull(GetMangaSchemaMini):
    name_translations = fields.List(fields.Nested(GetMangaNameTranslationsSchema))
    description = fields.String()
    genres = fields.List(fields.Nested(GetMangaGenreSchema))
    stats = fields.Method("get_stats")
    background_url = fields.String()
    promo_name_url = fields.String()
    promo_logo_url = fields.String()
    promo_background_url = fields.String()
    creator = fields.Nested(GetProfileSchema)
    author = fields.Nested(GetProfileSchema)
    created_at = fields.DateTime()
    privacy = fields.Nested("PrivacySchema")

    def get_stats(self, obj):
        ctx = Context.get(default={})

        stats = ctx.get("stats")
        if stats is None:
            return None
        
        return {
            "views": stats.views,
            "comments": stats.comments,
            "saves": stats.saves
        }
    
    
class MangaChapterSchema(Schema):
    id = fields.Integer()
    name = fields.String()
    tome = fields.Integer()
    chapter = fields.Integer()
    created_at = fields.DateTime()
    creator = fields.Nested(GetProfileSchema)
    privacy = fields.Nested(PrivacySchema)


class CreateMangaSuggestionSchema(Schema):
    link = fields.String()
    name = fields.String()
    comment = fields.String()

class GetMangaSuggestionSchema(Schema):
    id = fields.Integer()
    link = fields.String()
    name = fields.String()
    comment = fields.String()
    created_at = fields.DateTime()
    creator = fields.Nested("GetProfileSchema")

class GetViewerContextSchema(Schema):
    collections = fields.List(fields.Integer())

class GetMangaContextSchema(Schema):
    viewer = fields.Nested(GetViewerContextSchema)
    progress = fields.Nested("GetReadingProressSaveSchema")
