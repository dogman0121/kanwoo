from dataclasses import dataclass
from typing import List, Optional

from kanwoo.entities import FileAction, File, Privacy
from kanwoo.manga.dto import NameTranslationDTO


@dataclass
class AdminMainDashboardDTO:
    manga_reports_count: int
    chapters_reports_count: int
    manga_waiting_moderation_count: int
    chapter_waiting_moderation_count: int
    manga_sugesstions_count: int
    feedback_messages_count: int

@dataclass
class AdminMangaCreateDTO:
    name: str
    description: str | None = None
    type_id: int | None = None
    status_id: int | None = None
    adult_id: int | None = None
    year: int | None = None
    privacy_id: int = Privacy.PRIVATE.value
    genres_ids: list[int] | None = None
    poster: File | None = None
    background: File | None = None
    slug: str | None = None
    name_translations: list[NameTranslationDTO] | None = None
    promo_name: File | None = None
    promo_logo: File | None = None
    promo_background: File | None = None
    author_id: int | None = None


@dataclass
class AdminMangaUpdateDTO:
    slug: str
    name: str
    description: str | None
    type_id: int | None
    status_id: int | None
    adult_id: int | None
    year: int | None
    privacy_id: int
    name_translations: Optional[List[NameTranslationDTO]]
    genres_ids: Optional[List[int]]
    poster: Optional[File]
    background: Optional[File]
    poster_action: FileAction
    background_action: FileAction
    promo_name: Optional[File]
    promo_background: Optional[File]
    promo_logo: Optional[File]
    promo_name_action: FileAction
    promo_background_action: FileAction
    promo_logo_action: FileAction
    author_id: int | None
    change_author: bool = False


@dataclass
class AdminMangaFiltersDTO:
    query: str
    statuses: List[int]

@dataclass
class AdminProfileFiltersDTO:
    query: str