import pytest

from kanwoo.chapter.repositories import ChapterRepository

from .test_chapter_dynamic_light_job import make_chapter, make_service, session


@pytest.mark.parametrize("state, expected", [
    ("missing_all", [1]),
    ("missing_background", [1]),
    ("missing_page", [1]),
    ("complete", []),
    ("optimization_pending", []),
    ("source_pending", []),
    ("no_optimized_pages", []),
    ("source_not_original", []),
])
def test_repository_selects_only_recoverable_chapters(session, state, expected):
    chapter = make_chapter()
    parts = chapter.chapter_pages[0].optimized_pages
    if state != "missing_all":
        chapter.background_color_map = b"ready"
        for part in parts:
            part.color_map = b"ready"

    if state == "missing_background":
        chapter.background_color_map = None
    elif state == "missing_page":
        parts[0].color_map = None
    elif state == "optimization_pending":
        chapter.optimization_status_id = 1
        chapter.background_color_map = None
    elif state == "source_pending":
        chapter.chapter_pages[0].process_status_id = 1
        chapter.background_color_map = None
    elif state == "no_optimized_pages":
        chapter.chapter_pages[0].optimized_pages = []
        chapter.background_color_map = None
    elif state == "source_not_original":
        chapter.chapter_pages[0].is_orig = False
        chapter.background_color_map = None

    session.add(chapter)
    session.commit()

    assert ChapterRepository(session).get_incomplete_dynamic_light_ids() == expected


def test_recovered_chapter_disappears_from_next_scan(session):
    chapter = make_chapter()
    session.add(chapter)
    session.commit()
    repository = ChapterRepository(session)

    assert repository.get_incomplete_dynamic_light_ids() == [1]

    make_service(session).compute(chapter.id)

    assert repository.get_incomplete_dynamic_light_ids() == []
