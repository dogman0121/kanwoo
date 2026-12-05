from types import SimpleNamespace
from unittest.mock import Mock

import pytest
from marshmallow import ValidationError
from werkzeug.datastructures import MultiDict

from kanwoo.admin.services import AdminMangaService
from kanwoo.admin.utils import (
    convert_manga_create_form_into_create_dto,
    convert_manga_update_form_into_update_dto,
)
from kanwoo.entities import FileAction
from kanwoo.manga.dto import CreateMangaDTO, UpdateMangaDTO
from kanwoo.manga.exceptions import MangaInvalidData
from kanwoo.profile.exceptions import ProfileNotFoundException


@pytest.fixture
def form():
    return MultiDict({
        "name": "Manga",
        "slug": "manga",
        "privacy": "1",
        "author": "9",
        "name_translations": '[{"lang": 1, "name": "First"}, {"lang": 2, "name": "Second"}]',
    })


@pytest.fixture
def admin_service():
    profiles = Mock()
    crud = Mock()
    return AdminMangaService(Mock(), crud, profiles), crud, profiles


def test_create_maps_admin_form_to_shared_dto(admin_service, form):
    service, crud, profiles = admin_service
    dto = convert_manga_create_form_into_create_dto(form, MultiDict())

    assert service.create_manga(SimpleNamespace(id=2), dto) is crud.create.return_value

    profiles.get_profile_by_id.assert_called_once_with(9)
    creator_id, author_id, data = crud.create.call_args.args
    assert (creator_id, author_id) == (2, 9)
    assert isinstance(data, CreateMangaDTO)
    assert [item.name for item in data.name_translations] == ["First", "Second"]


@pytest.mark.parametrize(("author", "change_author"), [(None, False), ("", True)])
def test_update_distinguishes_omitted_and_cleared_author(admin_service, form, author, change_author):
    service, crud, profiles = admin_service
    del form["author"]
    if author is not None:
        form["author"] = author
    form["background_action"] = "delete"

    dto = convert_manga_update_form_into_update_dto(form, MultiDict())
    service.update_manga(SimpleNamespace(id=2), "old-slug", dto)

    crud.get.assert_called_once_with(slug="old-slug", system=True)
    manga, data = crud.update.call_args.args
    assert manga is crud.get.return_value
    assert isinstance(data, UpdateMangaDTO)
    assert data.slug == "manga"
    assert data.background_action is FileAction.DELETE
    assert data.poster_action is FileAction.KEEP
    assert crud.update.call_args.kwargs == {"change_author": change_author, "author_id": None}
    profiles.get_profile_by_id.assert_not_called()


def test_update_requires_file_for_replace_action(form):
    form["poster_action"] = "update"

    with pytest.raises(ValidationError, match="A file is required"):
        convert_manga_update_form_into_update_dto(form, MultiDict())


def test_create_rejects_missing_author_profile(admin_service, form):
    service, crud, profiles = admin_service
    profiles.get_profile_by_id.side_effect = ProfileNotFoundException
    dto = convert_manga_create_form_into_create_dto(form, MultiDict())

    with pytest.raises(MangaInvalidData):
        service.create_manga(SimpleNamespace(id=2), dto)

    crud.create.assert_not_called()
