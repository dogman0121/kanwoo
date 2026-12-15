from unittest.mock import Mock

import pytest
from sqlalchemy import select

from kanwoo.chapter.exceptions import ChapterDeleteNotAllowed
from kanwoo.chapter.models import Chapter, ChapterPage, OptimizedPage
from kanwoo.chapter.repositories import ChapterRepository
from kanwoo.chapter.services.chapter import ChapterService
from kanwoo.database import DBTransaction
from kanwoo.models import FileModel

from .test_chapter_dynamic_light_job import make_chapter, session


@pytest.fixture
def service(session):
    policy = Mock()
    policy.can_delete.return_value = True
    return ChapterService(
        db_transaction=DBTransaction(session),
        chapter_repo=ChapterRepository(session),
        chapter_policy=policy,
        unit_of_work=Mock(),
        pages_optimization_service=Mock(),
    )


@pytest.mark.parametrize("method", ["system_delete_chapter", "user_delete_chapter"])
def test_delete_commits_chapter_and_page_cascades_and_preserves_files(session, service, method):
    chapter = make_chapter()
    session.add(chapter)
    session.commit()
    file_ids = set(session.scalars(select(FileModel.uuid)))
    # Load children so SQLite verifies the ORM cascade without relying on FK enforcement.
    for page in chapter.chapter_pages:
        list(page.optimized_pages)

    if method == "user_delete_chapter":
        service.user_delete_chapter(Mock(), chapter)
    else:
        service.system_delete_chapter(chapter)

    # A rollback after the service returns must not undo the committed deletion.
    session.rollback()
    assert session.get(Chapter, 1) is None
    assert list(session.scalars(select(ChapterPage))) == []
    assert list(session.scalars(select(OptimizedPage))) == []
    assert set(session.scalars(select(FileModel.uuid))) == file_ids
    assert not any(file.is_deleted for file in session.scalars(select(FileModel)))


def test_forbidden_delete_preserves_chapter_and_pages(session, service):
    chapter = make_chapter()
    session.add(chapter)
    session.commit()
    service.chapter_policy.can_delete.return_value = False

    with pytest.raises(ChapterDeleteNotAllowed):
        service.user_delete_chapter(Mock(), chapter)

    session.commit()
    session.expire_all()
    assert session.get(Chapter, 1) is not None
    assert len(list(session.scalars(select(ChapterPage)))) == 2
    assert len(list(session.scalars(select(OptimizedPage)))) == 2
