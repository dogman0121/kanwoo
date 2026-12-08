from types import SimpleNamespace
from unittest.mock import MagicMock, Mock

import pytest

from kanwoo.collection.dto import (
    CollectionAddMangaDTO,
    CollectionRemoveMangaDTO,
    CollectionUpdateDTO,
)
from kanwoo.collection.exceptions import CollectionNotFoundException
from kanwoo.collection.models import Collection
from kanwoo.collection.permissions import CollectionPolicy
from kanwoo.collection.services import CollectionMangaService, CollectionService
from kanwoo.entities import Privacy
from kanwoo.exceptions import ApiForbidden
from kanwoo.profile.entity import AnonymousProfile


def test_update_accepts_keyword_dto_without_passing_it_to_policy():
    repo = Mock()
    transaction = MagicMock()
    service = CollectionService(repo, transaction)
    actor = SimpleNamespace(id=1)
    collection = SimpleNamespace(creator_id=1)
    data = CollectionUpdateDTO("Updated", "Description", Privacy.PUBLIC)

    assert service.update_collection(actor, collection, data=data) is collection
    assert (collection.name, collection.description, collection.privacy_id) == (
        data.name, data.description, data.privacy_id
    )
    repo.update_collection.assert_called_once_with(collection)
    transaction.__enter__.assert_called_once()


@pytest.mark.parametrize("actor", [AnonymousProfile(), SimpleNamespace(id=2)])
@pytest.mark.parametrize("operation", ["update", "delete", "add", "remove"])
def test_non_owner_cannot_modify_collection(actor, operation):
    repo = Mock()
    transaction = MagicMock()
    collection = SimpleNamespace(id=10, creator_id=1)
    service = CollectionService(repo, transaction)
    manga_service = CollectionMangaService(repo, transaction)

    with pytest.raises(ApiForbidden):
        if operation == "update":
            service.update_collection(
                actor, collection, CollectionUpdateDTO("Denied", "", Privacy.PUBLIC)
            )
        elif operation == "delete":
            service.delete_collection(actor, collection)
        elif operation == "add":
            manga_service.add(actor, collection, CollectionAddMangaDTO(5))
        else:
            manga_service.remove(actor, collection, CollectionRemoveMangaDTO(5))

    assert repo.mock_calls == []
    transaction.__enter__.assert_not_called()


def test_missing_collection_raises_not_found():
    repo = Mock()
    repo.get_collection_by_id_from_user.return_value = None
    service = CollectionService(repo, MagicMock())

    with pytest.raises(CollectionNotFoundException):
        service.get_collection_by_id_from_user(AnonymousProfile(), 999)


@pytest.mark.parametrize("operation", ["add", "remove"])
def test_owner_can_modify_manga_with_keyword_dto(operation):
    repo = Mock()
    repo.check_collection_has_manga.return_value = False
    transaction = MagicMock()
    service = CollectionMangaService(repo, transaction)
    actor = SimpleNamespace(id=1)
    collection = SimpleNamespace(id=10, creator_id=1)

    if operation == "add":
        service.add(actor, collection, add_manga_dto=CollectionAddMangaDTO(5))
        repo.add_manga_to_collection.assert_called_once_with(collection, 5)
    else:
        service.remove(actor, collection, remove_manga_dto=CollectionRemoveMangaDTO(5))
        repo.remove_manga_from_collection.assert_called_once_with(collection, 5)
    transaction.__enter__.assert_called_once()


@pytest.mark.parametrize("privacy", list(Privacy))
@pytest.mark.parametrize("by_link", [False, True])
def test_collection_instance_and_policy_agree_on_link_access(privacy, by_link):
    collection = Collection(creator_id=1, privacy_id=privacy)
    actor = AnonymousProfile()
    expected = privacy == Privacy.PUBLIC or (privacy == Privacy.BY_LINK and by_link)

    assert collection.can_view(actor.id, by_link=by_link) == expected
    assert CollectionPolicy.can_view(actor, collection, by_link=by_link) == expected
