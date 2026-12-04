import json

from dependency_injector.wiring import Provide, inject

from kanwoo import file_storage
from kanwoo.file_storage import CHAPTER_OBJECT_PREFIX, LEGACY_CHAPTER_OBJECT_PREFIX, S3Storage

from kanwoo.schemas import PrivacySchema, RefAttrSchema
from kanwoo.profile.schemas import GetProfileSchema

from marshmallow import Schema, fields

class GetPageSchema(Schema):
    uuid = fields.String()
    link = fields.Method("get_link")
    orig_filename = fields.String()
    width = fields.Integer()
    height = fields.Integer()

    def get_link(self, obj):
        return file_storage.get_url(obj.path)


class GetChapterSchemaMini(Schema):
    id = fields.Integer()
    name = fields.String()
    chapter = fields.Integer()
    created_at = fields.DateTime()

class GetChapterSchemaFull(GetChapterSchemaMini):
    # pages_count = fields.Integer()
    privacy = fields.Nested(PrivacySchema)
    next_chapter_id = fields.Integer()
    prev_chapter_id = fields.Integer()
    pages = fields.List(fields.Nested(GetPageSchema))
    creator = fields.Nested(GetProfileSchema)

class GetChapterContextSchema(Schema):
    translation = fields.Nested("GetTranslationSchemaFull")
    manga = fields.Nested("GetMangaSchemaMini")
    
class ChapterPermissionsSchema(Schema):
    edit = fields.Boolean()
    
class ChapterReadingProgressSchema(Schema):
    page = fields.Integer()


class ChapterUpdateReadingProgressSchema(Schema):
    page = fields.Integer()

class PageMetadataSchema(Schema):
    width = fields.Integer()
    height = fields.Integer()

class ChapterMetadataSchema(Schema):
    pages = fields.List(fields.Nested(PageMetadataSchema))