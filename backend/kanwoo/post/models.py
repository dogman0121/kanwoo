from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, ForeignKey, Text, select, func
from sqlalchemy.orm import Mapped, mapped_column, relationship, column_property

from kanwoo.models import BaseModel
from kanwoo.comment.models import Comment, PostComment


class PostVote(BaseModel):
    __tablename__ = "post_vote"
    __table_args__ = (CheckConstraint("vote IN (-1, 1)", name="ck_post_vote_vote"),)

    post_id: Mapped[int] = mapped_column(ForeignKey("post.id"), primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profile.id"), primary_key=True)
    vote: Mapped[int] = mapped_column(default=1, server_default="1")


class Post(BaseModel):
    __tablename__ = "post"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    text: Mapped[str] = mapped_column(Text)
    creator_id: Mapped[int] = mapped_column(ForeignKey("profile.id"))
    created_at: Mapped[datetime] = mapped_column(default=lambda: datetime.now(timezone.utc))
    is_deleted: Mapped[bool] = mapped_column(default=False)
    is_pinned: Mapped[bool] = mapped_column(default=False)

    creator: Mapped["Profile"] = relationship("Profile")
    likes_count: Mapped[int] = column_property(
        select(func.count(PostVote.post_id))
        .where(PostVote.post_id == id, PostVote.vote == 1)
        .correlate_except(PostVote)
        .scalar_subquery()
    )
    dislikes_count: Mapped[int] = column_property(
        select(func.count(PostVote.post_id))
        .where(PostVote.post_id == id, PostVote.vote == -1)
        .correlate_except(PostVote)
        .scalar_subquery()
    )
    comments_count: Mapped[int] = column_property(
        select(func.count(PostComment.comment_id))
        .join(Comment, Comment.id == PostComment.comment_id)
        .where(PostComment.post_id == id, Comment.is_deleted.is_(False))
        .correlate_except(PostComment, Comment)
        .scalar_subquery()
    )
