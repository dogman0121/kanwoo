from types import SimpleNamespace
from unittest.mock import Mock

import pytest

from kanwoo.database import DBTransaction
from kanwoo.exceptions import ApiForbidden, ApiNotFound
from kanwoo.comment.dto import CreateCommentDTO
from kanwoo.comment.permissions import CommentPolicy
from kanwoo.comment.services import CommentCRUDService, CommentPublicService
from kanwoo.profile.entity import AnonymousProfile


@pytest.fixture
def service():
    return CommentPublicService(Mock(), Mock(), CommentPolicy())


@pytest.mark.parametrize('actor', [None, AnonymousProfile(), SimpleNamespace(id=9)])
def test_public_delete_rejects_non_author_without_calling_crud(service, actor):
    comment = SimpleNamespace(creator_id=7)
    with pytest.raises(ApiForbidden):
        service.delete_comment(actor, comment)
    service.comment_crud_service.delete_comment.assert_not_called()


def test_public_delete_allows_author(service):
    comment = SimpleNamespace(creator_id=7)
    service.delete_comment(SimpleNamespace(id=7), comment)
    service.comment_crud_service.delete_comment.assert_called_once_with(comment)


@pytest.mark.parametrize('method', ['create_manga_comment', 'create_chapter_comment'])
def test_public_creation_passes_creator_id_to_crud(service, method):
    actor = SimpleNamespace(id=7)
    target = SimpleNamespace(id=3)
    data = CreateCommentDTO(text='Comment')
    result = getattr(service, method)(actor, target, data)
    crud_method = getattr(service.comment_crud_service, method)
    crud_method.assert_called_once_with(7, target, data)
    assert result is crud_method.return_value


@pytest.mark.parametrize('method', ['create_manga_comment', 'create_chapter_comment'])
def test_public_creation_rejects_anonymous_profile(service, method):
    with pytest.raises(ApiForbidden):
        getattr(service, method)(AnonymousProfile(), SimpleNamespace(id=3), CreateCommentDTO(text='Comment'))
    getattr(service.comment_crud_service, method).assert_not_called()


def test_public_read_preserves_viewer_context(service):
    comment = SimpleNamespace(user_vote=1, replies_count=3)
    service.comment_repo.get_comment_by_id_from_user.return_value = comment
    result = service.get_comment_by_id(SimpleNamespace(id=7), 3)
    assert result is comment
    assert result.user_vote == 1
    service.comment_repo.get_comment_by_id_from_user.assert_called_once_with(7, 3)


def test_public_read_allows_anonymous_profile(service):
    service.get_comment_by_id(AnonymousProfile(), 3)
    service.comment_repo.get_comment_by_id_from_user.assert_called_once_with(None, 3)


def test_public_read_raises_not_found(service):
    service.comment_repo.get_comment_by_id_from_user.return_value = None
    with pytest.raises(ApiNotFound):
        service.get_comment_by_id(AnonymousProfile(), 3)


def test_crud_reads_and_deletes_without_actor():
    repo = Mock()
    service = CommentCRUDService(repo, DBTransaction(Mock()))
    comment = service.get_comment_by_id(3)
    repo.get_comment_by_id.assert_called_once_with(3)
    service.delete_comment(comment)
    repo.delete_comment.assert_called_once_with(comment)
