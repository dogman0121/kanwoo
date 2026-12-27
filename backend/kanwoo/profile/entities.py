from dataclasses import asdict, dataclass, field
from datetime import datetime


@dataclass
class ProfileLinkEntity:
    id: int
    name: str
    link: str


@dataclass
class ProfileEntity:
    id: int
    slug: str
    name: str
    about: str | None = None
    avatar: str | None = None
    cover: str | None = None
    creator_id: int | None = None
    created_at: datetime | None = None
    links: list[ProfileLinkEntity] = field(default_factory=list)

    def to_dict(self):
        data = asdict(self)
        data["created_at"] = self.created_at.isoformat() if self.created_at else None
        return data

    @classmethod
    def from_dict(cls, data):
        data = dict(data)
        if data.get("created_at"):
            data["created_at"] = datetime.fromisoformat(data["created_at"])
        data["links"] = [ProfileLinkEntity(**link) for link in data.get("links", [])]
        return cls(**data)


@dataclass
class ProfileAuthEntity(ProfileEntity):
    owner_id: int | None = None
    role: int | None = None
    unread_notifications_count: int = 0
