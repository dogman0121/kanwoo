from dataclasses import dataclass
from enum import Enum
from typing import Optional, List

from kanwoo.entities import File

@dataclass
class CreateProfileDTO:
    name: str
    slug: str
    about: Optional[str]
    avatar: Optional[File]
    creator_id: Optional[int]
    owner_id: Optional[int]


@dataclass
class ProfileLinkDTO:
    name: str
    link: str

@dataclass
class UpdateProfileDTO:
    name: str
    slug: str
    about: Optional[str]
    avatar: Optional[File]
    avatar_action: str
    links: Optional[List[ProfileLinkDTO]]

class AvatarAction(Enum):
    KEEP = "keep"
    REMOVE = "remove"
    UPDATE = "update"


@dataclass
class EditMeDTO:
    profile_id: int
    files: dict[str, File]
    name: str
    slug: str
    about: str
    links: list[dict[str, str]]
    avatar: AvatarAction = AvatarAction.KEEP
    cover: AvatarAction = AvatarAction.KEEP


@dataclass
class NotificationPreferencesDTO:
    profile_id: int
    profile_new_subscriptions: bool | None = None
    translation_new_chapters: bool | None = None
    comment_replies: bool | None = None
    comment_likes: bool | None = None


@dataclass
class ProfilePermissionDTO:
    edit: bool
    delete: bool
