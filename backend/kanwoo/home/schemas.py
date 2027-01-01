from marshmallow import Schema, fields
from collections.abc import Sequence

from kanwoo.manga.schemas import GetMangaSchemaMini
from kanwoo.chapter.schemas import GetChapterSchemaMini
from kanwoo.collection.schemas import GetCollectionSchema
from kanwoo.post.schemas import PostSchema, PostContextSchema
from .entities import HeroBlockType, HomeBlockType
from .dto import HeroBlockDTO, ReadingProgressDTO

class GetHeroBlockData(Schema):
    pass

class GetHeroBlockManga(GetHeroBlockData):
    slug = fields.String()
    logo = fields.String()
    background = fields.String()
    name = fields.String()

class GetHeroBlockSchema(Schema):

    type = fields.Enum(HeroBlockType, by_value=True)
    detail = fields.Method("get_data")

    def get_data(self, obj):
        if obj.type == HeroBlockType.MANGA:
            return GetHeroBlockManga().dump({
                "slug": obj.detail.link.removeprefix("/manga/"),
                "logo": obj.detail.logo_url,
                "background": obj.detail.background_url,
                "name": obj.detail.name_url,
            })
        raise ValueError('Invalid hero block type')


class GetReadingProgressSchema(Schema):
    id = fields.Integer()
    page = fields.Integer()
    procent = fields.Float()
    manga = fields.Nested("GetMangaSchemaMini")
    chapter = fields.Nested("GetChapterSchemaMini")

class GetHomeMapItemSchema(Schema):
    type = fields.Enum(HomeBlockType, by_value=True)
    title = fields.String()
    hash = fields.String()

class GetHomeBlocksListSchema(Schema):
    blocks_hash = fields.List(fields.String())

class GetLastAddedChaptersPaginationSchema(Schema):
    cursor = fields.Dict(allow_none=True)
    has_more = fields.Boolean()

class GetHomeChapterSchema(GetChapterSchemaMini):
    manga = fields.Nested("GetMangaSchemaMini")

class GetLastAddedChaptersSchema(Schema):
    chapters = fields.List(fields.Nested(GetHomeChapterSchema))
    pagination = fields.Nested("GetLastAddedChaptersPaginationSchema")

class GetHomePostSchema(Schema):
    data = fields.Nested("PostSchema")
    context = fields.Nested("PostContextSchema")


class GetHomeBlockSchema(Schema):
    # Маппинг: HomeBlockType -> Класс схемы marshmallow
    TYPE_MAPPING = {
        HomeBlockType.COLLECTIONS_LIST: GetCollectionSchema,
        HomeBlockType.POSTS_LIST: GetHomePostSchema,
        HomeBlockType.HERO: GetHeroBlockSchema,
        HomeBlockType.READING_PROGRESSES: GetReadingProgressSchema,
        HomeBlockType.MANGA_LIST: GetMangaSchemaMini,
        HomeBlockType.LAST_ADDED_CHAPTERS: GetLastAddedChaptersSchema,
    }

    data = fields.Method("get_data")

    def get_data(self, obj):
        return self.serialize_data(obj)

    def _serialize_block(self, block_type, block_data):
        schema_cls = self.TYPE_MAPPING.get(block_type)
        if not schema_cls:
            raise ValueError(
                f'Unsupported block type: {block_type}. '
                f'Make sure it is registered in TYPE_MAPPING.'
            )

        is_collection = isinstance(block_data, Sequence) and not isinstance(
            block_data, (str, bytes, dict)
        )

        return schema_cls().dump(block_data, many=is_collection)

    def serialize_data(self, obj):
        if obj is None:
            return None

        block_type, data = obj
        return self._serialize_block(block_type, data)
