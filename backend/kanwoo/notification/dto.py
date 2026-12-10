from dataclasses import dataclass


@dataclass
class MangaModeratedNotification:
    status: int
    message: str