from typing import Optional
from sqlalchemy import exists, select, func

from kanwoo.entities import Privacy
from kanwoo.models import page_paginate
from kanwoo.repositories import BaseRepository
from kanwoo.manga.models import Manga, MangaGenre
from kanwoo.collection.models import CatalogTopic, CollectionManga

class SearchRepository(BaseRepository):
    def search_manga(
        self, 
        page: int, 
        per_page: int, 
        query: Optional[str] = None, 
        genres: Optional[list[int]] = None, 
        types: Optional[list[int]] = None, 
        statuses: Optional[list[int]] = None, 
        adults: Optional[list[int]] = None, 
        year_from: Optional[int] = None, 
        year_to: Optional[int] = None,
        topic: Optional[str] = None
    ):
        orm_query = (
            select(Manga)
            .filter(
                Manga.privacy_id == Privacy.PUBLIC.value
            )
        )

        # Получаем список манги по топику 
        if topic:
            orm_query = orm_query.where(
                Manga.id.in_(
                    select(CollectionManga.manga_id)
                    .join(
                        CatalogTopic,
                        CatalogTopic.collection_id == CollectionManga.collection_id
                    )
                    .where(CatalogTopic.slug == topic)  
                )
            )

        if genres:
            orm_query = orm_query.filter(
                exists(
                    select(MangaGenre.genre_id)
                    .where(MangaGenre.c.manga_id == Manga.id)
                ).where(MangaGenre.genre_id.in_(genres) == True)
            )

        if types:
            orm_query = orm_query.filter(exists().where(Manga.type_id.in_(types)))

        if statuses:
            orm_query = orm_query.filter(exists().where(Manga.status_id.in_(statuses)))

        if adults:
            orm_query = orm_query.filter(exists().where(Manga.adult_id.in_(adults)))

        if year_from:
            orm_query = orm_query.filter(Manga.year >= year_from)
        
        if year_to:
            orm_query = orm_query.filter(Manga.year <= year_to)

        if query:
            orm_query = orm_query.filter(func.lower(Manga.name).like(f"%{query.lower()}%"))


        results, total_count = page_paginate(self.db_session, orm_query, page, per_page)

        return results, total_count