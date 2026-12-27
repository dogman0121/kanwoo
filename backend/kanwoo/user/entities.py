from dataclasses import asdict, dataclass
from datetime import datetime


@dataclass
class UserEntity:
    id: int
    email: str | None
    password: str | None
    created_at: datetime | None
    has_yandex_oauth: bool = False

    @property
    def has_password_auth(self):
        return self.password is not None

    def to_dict(self):
        data = asdict(self)
        data["created_at"] = self.created_at.isoformat() if self.created_at else None
        return data

    @classmethod
    def from_dict(cls, data):
        data = dict(data)
        if data.get("created_at"):
            data["created_at"] = datetime.fromisoformat(data["created_at"])
        return cls(**data)
