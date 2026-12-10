from enum import Enum, IntEnum

class NotificationDeleteModeEnum(Enum):
    ALL = "all"
    SELECTED = "selected"

class NotificationTypeEnum(IntEnum):
    PROFILE_SUBSCRIBED = 0

    COMMENT_LIKED = 1
    COMMENT_REPLIED = 2
    COMMENT_DELETED = 3

    TRANSLATION_CHAPTER_ADDED = 4
    
    MANGA_MODERATED = 5