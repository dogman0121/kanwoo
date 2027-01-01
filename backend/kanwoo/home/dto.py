from typing import Union, Optional, List
from dataclasses import dataclass

from kanwoo.chapter.models import Chapter
from kanwoo.manga.models import Manga
from .entities import HeroBlockType, HomeBlockType

@dataclass
class HeroMangaDetailDTO:
    link: str
    logo_url: str
    background_url: str
    name_url: str

@dataclass
class HeroProgressDetailDTO:
    pass

@dataclass
class HeroAdDetailDTO:
    pass

type HeroBlockDetail = HeroMangaDetailDTO | HeroProgressDetailDTO | HeroAdDetailDTO

@dataclass
class HeroBlockDTO:
    type: HeroBlockType
    detail: HeroBlockDetail

@dataclass
class ReadingProgressDTO:
    id: int
    page: int
    chapter: Chapter
    manga: Manga
    procent: float

@dataclass
class LastAddedChaptersDTO:
    chapters: List[Chapter]
    pagination: dict

@dataclass
class HomeMapItemDTO:
    type: HomeBlockType
    hash: Optional[str]
    title: str