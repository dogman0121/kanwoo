from dataclasses import dataclass


@dataclass
class MangaModeratedNotification:
    moderation_status_id: int

@dataclass
class CommentRepliedNotification:
    reply_id: int

@dataclass
class CommentLikedNotification:
    comment_id: int
    liker_id: int

@dataclass
class CommentDeletedNotification:
    comment_id: int