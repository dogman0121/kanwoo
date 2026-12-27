from sqlalchemy import select, func, delete
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.orm import joinedload

from kanwoo.repositories import BaseRepository
from kanwoo.models import cursor_paginate

from .models import Post, PostVote


class PostRepository(BaseRepository):
    model = Post

    def _query(self):
        return select(Post).where(Post.is_deleted.is_(False)).options(
            joinedload(Post.creator),
        ).execution_options(populate_existing=True)

    def get_post(self, post_id):
        return self.db_session.execute(self._query().where(Post.id == post_id)).scalar_one_or_none()

    def get_posts(self, cursor, limit, creator_id=None):
        query = self._query()
        if creator_id is not None:
            query = query.where(Post.creator_id == creator_id)
        total_count = self.db_session.scalar(select(func.count()).select_from(query.subquery()))
        posts, new_cursor, has_more = cursor_paginate(
            Post, self.db_session, query, cursor=cursor, limit=limit, direction="desc",
        )
        return posts, new_cursor, has_more, total_count

    def get_post_votes(self, profile_id, post_ids):
        query = select(PostVote.post_id, PostVote.vote).where(
            PostVote.profile_id == profile_id, PostVote.post_id.in_(post_ids),
        )
        return dict(self.db_session.execute(query).all())

    def set_like(self, post_id, profile_id, liked):
        if liked:
            self.set_vote(post_id, profile_id, 1)
        else:
            self.db_session.execute(delete(PostVote).where(
                PostVote.post_id == post_id, PostVote.profile_id == profile_id,
                PostVote.vote == 1,
            ))

    def get_post_vote(self, profile_id, post_id):
        return self.db_session.scalar(select(PostVote.vote).where(
            PostVote.post_id == post_id, PostVote.profile_id == profile_id,
        ))

    def set_vote(self, post_id, profile_id, vote):
        if vote == 0:
            self.db_session.execute(delete(PostVote).where(
                PostVote.post_id == post_id, PostVote.profile_id == profile_id,
            ))
        else:
            self.db_session.execute(insert(PostVote).values(
                post_id=post_id, profile_id=profile_id, vote=vote,
            ).on_conflict_do_update(
                index_elements=["post_id", "profile_id"], set_={"vote": vote},
            ))
