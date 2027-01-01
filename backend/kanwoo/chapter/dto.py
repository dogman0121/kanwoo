from typing import Optional, List, Dict

from dataclasses import dataclass

from kanwoo.chapter.entity import ChapterPagesOptimizationStatus
from kanwoo.manga.models import Manga
from kanwoo.translation.models import Translation

@dataclass(frozen=True)
class CreateChapterPageDTO:
    file_uuid: str
    width: int
    height: int
    is_orig: bool = True
    process_status_id: int = ChapterPagesOptimizationStatus.WAITING.value


@dataclass(frozen=True)
class ExistingChapterPageDTO:
    file_uuid: str


@dataclass(frozen=True, kw_only=True)
class CreateChapterDTO:
    translation_id: int
    creator_id: int
    chapter: int
    privacy_id: int
    pages: list[CreateChapterPageDTO]
    name: str | None = None
    extra_number: int | None = None
    main_color: str | None = None
    optimization_status_id: int = ChapterPagesOptimizationStatus.WAITING.value


@dataclass(frozen=True, kw_only=True)
class UpdateChapterDTO:
    chapter: int
    privacy_id: int
    pages: list[CreateChapterPageDTO | ExistingChapterPageDTO]
    name: str | None = None
    extra_number: int | None = None
    main_color: str | None = None
    main_color_supplied: bool = False
    optimization_status_id: int | None = None
    reset_background_color_map: bool = False


@dataclass
class ChapterMetadataDTO:
    pages: List[Dict[str, int]]

@dataclass
class ChapterContextDTO:
    manga: Optional[Manga]
    translation: Optional[Translation]