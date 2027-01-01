"""Образец теста сервиса. Общие правила: docs/testing.md в корне репозитория."""

from types import SimpleNamespace
from unittest.mock import Mock

import pytest

from kanwoo.comment.permissions import CommentPolicy
from kanwoo.comment.repositories import CommentRepository
from kanwoo.comment.services import CommentCRUDService, CommentPublicService
from kanwoo.exceptions import ApiForbidden


@pytest.fixture
def comment_service():
    # Подменяем зависимости, сохраняя настоящие сервис и политику доступа.
    return CommentPublicService(
        comment_repo=Mock(spec=CommentRepository),
        comment_crud_service=Mock(spec=CommentCRUDService),
        comment_policy=CommentPolicy(),
    )


def test_author_can_delete_own_comment(comment_service):
    # Подготовка: автор и принадлежащий ему комментарий.
    author = SimpleNamespace(id=7)
    comment = SimpleNamespace(id=11, creator_id=7)

    # Действие: вызываем публичный метод сервиса.
    comment_service.delete_comment(author, comment)

    # Проверка: удаление разрешено и передано зависимости, выполняющей запись.
    comment_service.comment_crud_service.delete_comment.assert_called_once_with(comment)


def test_other_profile_cannot_delete_comment(comment_service):
    # Подготовка: комментарий принадлежит другому профилю.
    viewer = SimpleNamespace(id=9)
    comment = SimpleNamespace(id=11, creator_id=7)

    # Действие и проверка ожидаемого отказа.
    with pytest.raises(ApiForbidden):
        comment_service.delete_comment(viewer, comment)

    # Проверка: отказ не должен приводить к удалению данных.
    comment_service.comment_crud_service.delete_comment.assert_not_called()
