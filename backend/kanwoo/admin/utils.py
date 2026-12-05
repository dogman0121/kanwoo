from marshmallow import ValidationError
from kanwoo.entities import FileAction
from kanwoo.manga.dto import NameTranslationDTO
from kanwoo.manga.schemas import GetMangaCreateNameTranslationSchema

from .schemas import AdminMangaCreateSchema, AdminMangaUpdateSchema
from .dto import AdminMangaCreateDTO, AdminMangaUpdateDTO

def _convert_name_translations_schema_into_dto(name_translations_schema):
    name_translations = []
    for translation_schema in GetMangaCreateNameTranslationSchema(many=True).load(name_translations_schema):
        t = NameTranslationDTO(
            lang_id=translation_schema.get("lang"),
            name=translation_schema.get("name")
        )
        name_translations.append(t)

    return name_translations

def _convert_manga_create_form_into_dict(form, files):
    return {
        "slug": form.get("slug"),
        "name": form.get("name"),
        "description": form.get("description"),
        "type": form.get("type") or None,
        "status": form.get("status") or None,
        "adult": form.get("adult") or None,
        "genres": form.getlist("genre"),
        "year": form.get("year") or None,
        "background": files.get("background"),
        "poster": files.get("poster"),
        "name_translations": form.get("name_translations", "[]"),
        "promo_name": files.get("promo_name"),
        "promo_logo": files.get("promo_logo"),
        "promo_background": files.get("promo_background"),
        **({"privacy": form["privacy"]} if form.get("privacy") else {}),
        "author": form.get("author") or None
    }

def _convert_manga_create_schema_into_dto(schema):
    name_translations = _convert_name_translations_schema_into_dto(schema.get("name_translations"))

    return AdminMangaCreateDTO(
        name = schema.get("name"),
        slug = schema.get("slug"),
        description = schema.get("description"),
        type_id = schema.get("type"),
        status_id = schema.get("status"),
        adult_id = schema.get("adult"),
        year = schema.get("year"),
        genres_ids = schema.get("genres"),
        privacy_id= schema.get("privacy"),
        name_translations = name_translations,
        poster = schema.get("poster"),
        background = schema.get("background"),
        promo_name = schema.get("promo_name"),
        promo_logo = schema.get("promo_logo"),
        promo_background = schema.get("promo_background"),
        author_id=schema.get("author"),
    )

def _convert_manga_update_form_into_dict(form, files):
    return {
        "slug": form.get("slug"),
        "name": form.get("name"),
        "description": form.get("description"),
        "type": form.get("type", 1) or None,
        "status": form.get("status", 1) or None,
        "adult": form.get("adult", 1) or None,
        "genres": form.getlist("genre"),
        "year": form.get("year") or None,
        "background": files.get("background"),
        "poster": files.get("poster"),
        "name_translations": form.get("name_translations", "[]"),
        "promo_name": files.get("promo_name"),
        "promo_logo": files.get("promo_logo"),
        "promo_background": files.get("promo_background"),
        "privacy": form.get("privacy"),
        **({"author": form.get("author") or None} if "author" in form else {}),
        "poster_action": form.get("poster_action", FileAction.UPDATE.value if files.get("poster") else FileAction.KEEP.value),
        "background_action": form.get("background_action", FileAction.UPDATE.value if files.get("background") else FileAction.KEEP.value),
        "promo_name_action": form.get("promo_name_action", FileAction.UPDATE.value if files.get("promo_name") else FileAction.KEEP.value),
        "promo_logo_action": form.get("promo_logo_action", FileAction.UPDATE.value if files.get("promo_logo") else FileAction.KEEP.value),
        "promo_background_action": form.get("promo_background_action", FileAction.UPDATE.value if files.get("promo_background") else FileAction.KEEP.value)
    }

def _convert_manga_update_schema_into_dto(schema):
    name_translations = _convert_name_translations_schema_into_dto(schema.get("name_translations"))

    return AdminMangaUpdateDTO(
        name = schema.get("name"),
        slug = schema.get("slug"),
        description = schema.get("description"),
        type_id = schema.get("type"),
        status_id = schema.get("status"),
        adult_id = schema.get("adult"),
        year = schema.get("year"),
        genres_ids = schema.get("genres"),
        privacy_id= schema.get("privacy"),
        name_translations = name_translations,
        poster = schema.get("poster"),
        background = schema.get("background"),
        promo_name = schema.get("promo_name"),
        promo_logo = schema.get("promo_logo"),
        promo_background = schema.get("promo_background"),
        author_id=schema.get("author"),
        change_author="author" in schema,
        poster_action =schema.get("poster_action"),
        background_action=schema.get("background_action"),
        promo_name_action=schema.get("promo_name_action"),
        promo_logo_action=schema.get("promo_logo_action"),
        promo_background_action=schema.get("promo_background_action")
    )

def convert_manga_create_form_into_create_dto(form, files):
    create_dict = _convert_manga_create_form_into_dict(form, files)

    create_schema = AdminMangaCreateSchema().load(create_dict)

    create_dto = _convert_manga_create_schema_into_dto(create_schema)

    return create_dto

def convert_manga_update_form_into_update_dto(form, files):
    update_dict = _convert_manga_update_form_into_dict(form, files)

    update_schema = AdminMangaUpdateSchema().load(update_dict)

    for field in ("poster", "background", "promo_name", "promo_logo", "promo_background"):
        action = update_schema[field + "_action"]
        if action == FileAction.UPDATE and not update_schema[field]:
            raise ValidationError({field: ["A file is required for update."]})
        if action == FileAction.DELETE:
            update_schema[field] = None

    update_dto = _convert_manga_update_schema_into_dto(update_schema)

    return update_dto
