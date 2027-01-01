from enum import StrEnum
from dataclasses import dataclass
from base64 import urlsafe_b64decode, urlsafe_b64encode
from binascii import Error as Base64Error
import json

class HeroBlockType(StrEnum):
    MANGA = "manga"
    READING_PROGRESS = "progress"
    AD = "ad"
    MESSAGE = "message"

@dataclass(frozen=True, slots=True)
class HashBody:
    type: "HomeBlockType"
    uid: str

    def encode(self) -> str:
        return urlsafe_b64encode(
            json.dumps({"type": self.type.value, "uid": self.uid}).encode("utf-8")
        ).decode("ascii")

    @classmethod
    def decode(cls, hash: str):
        try:
            decoded = json.loads(
                urlsafe_b64decode(hash)
            )

            if not isinstance(decoded, dict) or not isinstance(decoded.get("uid"), str) or not decoded["uid"]:
                raise ValueError("Invalid uid")
            return cls(type=HomeBlockType(decoded.get("type")), uid=decoded["uid"])
        except (ValueError, TypeError, UnicodeError, Base64Error) as exc:
            raise ValueError("Invalid hash") from exc

class HomeBlockType(StrEnum):
    HERO = "hero"
    READING_PROGRESSES = "reading_progresses"
    MANGA_LIST = "manga_list"
    POSTS_LIST = "posts_list"
    COLLECTIONS_LIST = "collections_list"
    LAST_ADDED_CHAPTERS = "last_added_chapters"
