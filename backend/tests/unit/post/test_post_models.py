import pytest
from sqlalchemy import select

from kanwoo.post.models import Post


@pytest.mark.parametrize(
    ("counter_name", "foreign_key"),
    [
        ("likes_count", "post_vote.post_id"),
        ("dislikes_count", "post_vote.post_id"),
        ("comments_count", "post_comment.post_id"),
    ],
)
def test_post_counters_correlate_with_inherited_id(counter_name, foreign_key):
    statement = select(Post.__table__.c.id, getattr(Post, counter_name))
    compiled = statement.compile()

    assert f"{foreign_key} = post.id" in str(compiled)
    assert all(not callable(value) for value in compiled.params.values())
