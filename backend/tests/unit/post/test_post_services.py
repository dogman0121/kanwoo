from types import SimpleNamespace
from unittest.mock import Mock

import pytest

from kanwoo.database import DBTransaction
from kanwoo.exceptions import ApiForbidden, ApiNotFound
from kanwoo.post.dto import PostCreateDTO
from kanwoo.post.permissions import PostPolicy
from kanwoo.post.services import PostCRUDService, PostPublicService, PostContextService


def test_creation_rolls_back_if_flush_fails():
    session = Mock()
    session.flush.side_effect = RuntimeError("write failed")
    service = PostCRUDService(Mock(), DBTransaction(session))
    with pytest.raises(RuntimeError):
        service.create(7, PostCreateDTO(text="Hello"))
    session.rollback.assert_called_once()
    session.commit.assert_not_called()


def test_anonymous_creation_and_foreign_deletion_do_not_write():
    crud = Mock()
    service = PostPublicService(Mock(), PostPolicy(), crud, DBTransaction(Mock()))
    with pytest.raises(ApiForbidden):
        service.create(SimpleNamespace(id=None), PostCreateDTO(text="Hello"))
    with pytest.raises(ApiForbidden):
        service.delete(SimpleNamespace(id=2), SimpleNamespace(creator_id=7))
    crud.create.assert_not_called()
    crud.delete.assert_not_called()


def test_missing_post_is_not_found():
    repo = Mock()
    repo.get_post.return_value = None
    service = PostPublicService(repo, PostPolicy(), Mock(), DBTransaction(Mock()))
    with pytest.raises(ApiNotFound):
        service.get_post(SimpleNamespace(id=None), 123)


def test_list_context_loads_likes_in_one_batch():
    repo = Mock()
    repo.get_post_votes.return_value = {1: -1, 2: 1}
    service = PostContextService(PostPolicy(), repo)
    posts = [SimpleNamespace(id=1, creator_id=7), SimpleNamespace(id=2, creator_id=8)]
    assert service.get_many(SimpleNamespace(id=7), posts) == [
        {"liked": False, "vote": -1, "can_delete": True},
        {"liked": True, "vote": 1, "can_delete": False},
    ]
    repo.get_post_votes.assert_called_once_with(7, [1, 2])


def test_anonymous_or_empty_context_does_not_query_likes():
    repo = Mock()
    service = PostContextService(PostPolicy(), repo)
    post = SimpleNamespace(id=1, creator_id=7)
    assert service.get(SimpleNamespace(id=None), post) == {"liked": False, "vote": None, "can_delete": False}
    assert service.get_many(SimpleNamespace(id=7), []) == []
    repo.get_post_votes.assert_not_called()


def test_failed_vote_rolls_back_and_anonymous_vote_does_not_write():
    repo = Mock()
    session = Mock()
    service = PostPublicService(repo, PostPolicy(), Mock(), DBTransaction(session))
    post = SimpleNamespace(id=1, creator_id=7)
    with pytest.raises(ApiForbidden):
        service.set_vote(SimpleNamespace(id=None), post, -1)
    repo.set_vote.assert_not_called()
    repo.set_vote.side_effect = RuntimeError("write failed")
    with pytest.raises(RuntimeError):
        service.set_vote(SimpleNamespace(id=7), post, -1)
    session.rollback.assert_called_once()
    session.commit.assert_not_called()
