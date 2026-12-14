from dataclasses import dataclass
from typing import List, Optional

from kanwoo.entities import File, FileAction, Privacy
from kanwoo.manga.dto import NameTranslationDTO


@dataclass(frozen=True)
class ChapterPageDTO:
    uuid: str
    is_new: bool
    width: int | None = None
    height: int | None = None


@dataclass(frozen=True, kw_only=True)
class ChapterDetailsDTO:
    chapter: int
    privacy_id: int
    name: str | None = None
    extra_number: int | None = None
    main_color: str | None = None


@dataclass(frozen=True)
class CreateStudioChapterDTO(ChapterDetailsDTO):
    pages: list[ChapterPageDTO]


@dataclass(frozen=True)
class UpdateStudioChapterDTO(ChapterDetailsDTO):
    pages: list[ChapterPageDTO]
    main_color_supplied: bool = False


@dataclass
class CreateStudioMangaDTO:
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


@dataclass
class UpdateStudioMangaDTO:
    slug: str
    name: str
    description: str
    type_id: int
    status_id: int
    adult_id: int
    year: int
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
