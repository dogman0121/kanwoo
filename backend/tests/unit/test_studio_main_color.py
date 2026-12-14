from inspect import unwrap
from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from flask import Flask
from marshmallow import ValidationError

from kanwoo.exceptions import setup_exceptions
from kanwoo.studio.handlers.update_translation_handler import update_translation_handler
from kanwoo.studio.permissions import StudioChapterPolicy, StudioTranslationPolicy
from kanwoo.studio.schemas import (
    CreateStudioChapterSchema, CreateStudioMangaTranslationSchema, CreateStudioProfileTranslationSchema,
    UpdateStudioChapterSchema, UpdateStudioTranslationSchema,
)
from kanwoo.studio.services import StudioChapterService, StudioTranslationService
from kanwoo.translation.entities import ReadingModeEnum
from kanwoo.translation.models import Translation
from kanwoo.translation.dto import UpdateTranslationDTO
from kanwoo.studio.dto import ChapterPageDTO, UpdateStudioChapterDTO
from kanwoo.translation.permissions import TranslationPolicy
from kanwoo.chapter.permissions import ChapterPolicy
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.profile.models import Profile
from kanwoo.permissions import Role
from kanwoo.unit_of_work import UnitOfWork

from .test_chapter_dynamic_light_job import make_chapter, stored_file, session


@pytest.mark.parametrize("color", ["#aBc123", None])
def test_color_schema_accepts_optional_rgb_hex_and_normalizes_case(color):
    data = UpdateStudioTranslationSchema().load({"main_color": color})
    assert data["main_color"] == (color.upper() if color else None)


@pytest.mark.parametrize("color", ["#ABC", "#12345678", "rgb(1,2,3)", "#zzzzzz", "", 123])
def test_color_schema_rejects_non_rgb_hex(color):
    with pytest.raises(ValidationError):
        UpdateStudioTranslationSchema().load({"main_color": color})


@pytest.mark.parametrize("schema", [CreateStudioMangaTranslationSchema, CreateStudioProfileTranslationSchema])
def test_translation_creation_does_not_accept_main_color(schema):
    with pytest.raises(ValidationError) as error:
        schema().load({"main_color": "#ABCDEF"})
    assert "main_color" in error.value.messages


@pytest.mark.parametrize("supplied, color, expected", [
    (False, None, "#ABCDEF"), (True, None, None), (True, "#112233", "#112233"),
])
def test_chapter_update_preserves_sets_or_clears_color(session, supplied, color, expected):
    chapter = make_chapter()
    session.add(chapter)
    session.commit()
    data = UpdateStudioChapterDTO(
        chapter=1, privacy_id=1,
        pages=[ChapterPageDTO(uuid=page.uuid, is_new=False) for page in chapter.chapter_pages],
        main_color=color, main_color_supplied=supplied,
    )
    policy = Mock()
    service = StudioChapterService(
        ChapterRepository(session), policy, Mock(), UnitOfWork(session), Mock(), Mock(),
    )

    service.update_chapter(SimpleNamespace(id=1), chapter.id, data)
    session.expire_all()

    assert chapter.main_color == expected
    service.optimization_service.enqueue_chapter.assert_not_called()


def test_chapter_creation_persists_manual_color(session):
    data = CreateStudioChapterSchema().load({
        "chapter": 1, "privacy_id": 1, "main_color": "#aabbcc",
        "pages": [{"uuid": "11111111-1111-4111-8111-111111111111", "width": 2, "height": 2}],
    })
    service = StudioChapterService(
        ChapterRepository(session), Mock(), Mock(), UnitOfWork(session), Mock(), Mock(),
    )
    service._get_uploaded_file = Mock(return_value=stored_file(data.pages[0].uuid))

    chapter = service.create_chapter(SimpleNamespace(id=1), SimpleNamespace(id=1), data)
    session.expire_all()

    assert chapter.main_color == "#AABBCC"


@pytest.mark.parametrize("supplied, color, expected", [
    (False, None, "#ABCDEF"), (True, None, None), (True, "#112233", "#112233"),
])
def test_translation_service_preserves_sets_or_clears_manual_color(supplied, color, expected):
    repository = Mock()
    service = StudioTranslationService(repository, Mock(), Mock(), Mock(), Mock())
    translation = Translation(main_color="#ABCDEF")
    data = UpdateTranslationDTO(
        name="Translation", privacy_id=1, default_reading_mode_id=ReadingModeEnum.VERTICAL,
        main_color=color, main_color_supplied=supplied,
    )

    service.update_translation(SimpleNamespace(id=1), translation, data)

    assert translation.main_color == expected
    repository.update_translation.assert_called_once()


def test_update_chapter_schema_distinguishes_omission_and_clear():
    base = {"chapter": 1, "privacy_id": 1, "pages": []}
    assert not UpdateStudioChapterSchema().load(base).main_color_supplied
    assert UpdateStudioChapterSchema().load({**base, "main_color": None}).main_color_supplied


@pytest.mark.parametrize("admin, creator, allowed", [(False, 1, True), (True, 2, True), (False, 2, False)])
def test_existing_policies_control_color_editing(admin, creator, allowed):
    profile = Profile(id=1, role=Role.ADMIN if admin else 0)
    chapter = make_chapter()
    chapter.creator_id = creator
    translation = Translation(creator_id=creator)

    assert StudioChapterPolicy(ChapterPolicy()).can_edit(profile, chapter) is allowed
    assert StudioTranslationPolicy(TranslationPolicy()).can_edit(profile, translation) is allowed


def test_translation_update_http_passes_actor_and_manual_color():
    app = Flask(__name__)
    setup_exceptions(app)
    actor = SimpleNamespace(id=7)
    service = Mock()
    service.update_translation.return_value = SimpleNamespace(id=2, name="Translation", main_color="#AABBCC")
    handler = unwrap(update_translation_handler)
    app.add_url_rule("/studio/translations/2", view_func=lambda: handler(actor, 2, service), methods=["PUT"])

    response = app.test_client().put("/studio/translations/2", json={
        "name": "Translation", "privacy_id": 1, "default_reading_mode_id": ReadingModeEnum.VERTICAL.value,
        "main_color": "#aabbcc",
    })

    assert response.status_code == 200
    assert response.json["data"]["main_color"] == "#AABBCC"
    service.get_translation_by_id.assert_called_once_with(actor, 2)
    dto = service.update_translation.call_args.args[2]
    assert dto.main_color == "#AABBCC"
    assert dto.main_color_supplied

    response = app.test_client().put("/studio/translations/2", json={"main_color": "invalid"})
    assert response.status_code == 400
    assert "main_color" in response.json["error"]["detail"]
