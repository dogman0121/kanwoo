from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, ForeignKey, Text, select, func
from sqlalchemy.orm import Mapped, mapped_column, relationship, column_property, declared_attr

from kanwoo.models import EntityModel, BaseModel
from kanwoo.comment.models import Comment, PostComment


class PostVote(BaseModel):
    __tablename__ = "post_vote"
    __table_args__ = (CheckConstraint("vote IN (-1, 1)", name="ck_post_vote_vote"),)

    post_id: Mapped[int] = mapped_column(ForeignKey("post.id"), primary_key=True)
    profile_id: Mapped[int] = mapped_column(ForeignKey("profile.id"), primary_key=True)
    vote: Mapped[int] = mapped_column(default=1, server_default="1")


class Post(EntityModel):
    __tablename__ = "post"

    text: Mapped[str] = mapped_column(Text)
    creator_id: Mapped[int] = mapped_column(ForeignKey("profile.id"))
    is_deleted: Mapped[bool] = mapped_column(default=False)
    is_pinned: Mapped[bool] = mapped_column(default=False)

    creator: Mapped["Profile"] = relationship("Profile")

    @declared_attr
    def likes_count(cls) -> Mapped[int]:
        return column_property(
            select(func.count(PostVote.post_id))
            .where(PostVote.post_id == cls.id, PostVote.vote == 1)
            .correlate_except(PostVote)
            .scalar_subquery()
        )

    @declared_attr
    def dislikes_count(cls) -> Mapped[int]:
        return column_property(
            select(func.count(PostVote.post_id))
            .where(PostVote.post_id == cls.id, PostVote.vote == -1)
            .correlate_except(PostVote)
            .scalar_subquery()
        )

    @declared_attr
    def comments_count(cls) -> Mapped[int]:
        return column_property(
            select(func.count(PostComment.comment_id))
            .join(Comment, Comment.id == PostComment.comment_id)
            .where(PostComment.post_id == cls.id, Comment.is_deleted.is_(False))
            .correlate_except(PostComment, Comment)
            .scalar_subquery()
        )
