from sqlalchemy import select, exists, func, or_, and_
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload, joinedload, undefer

from kanwoo.logs import log_runtime
from kanwoo.entities import Privacy
from kanwoo.models import cursor_paginate
from kanwoo.repositories import BaseRepository
from kanwoo.translation.models import Translation
from kanwoo.manga.models import Manga
from kanwoo.moderation.entity import ModerationStatus
from kanwoo.translation.entities import ReadingModeEnum

from .exceptions import ChapterWithNumberAlreadyExists
from .entity import ChapterPagesOptimizationStatus
from .models import CHAPTER_NUMBER_CONSTRAINT, Chapter, ChapterPage, OptimizedPage

class ChapterRepository(BaseRepository):

    def get_waiting_optimization_ids(self) -> list[int]:
        stmt = select(Chapter.id).where(
            Chapter.optimization_status_id == ChapterPagesOptimizationStatus.WAITING.value
        ).order_by(Chapter.id)
        return self.db_session.scalars(stmt).all()

    @log_runtime
    def get_incomplete_dynamic_light_ids(self) -> list[int]:
        completed = ChapterPagesOptimizationStatus.COMPLETED.value
        optimized_pages = (
            select(OptimizedPage.file_uuid)
            .join(OptimizedPage.source_page)
            .where(
                OptimizedPage.chapter_id == Chapter.id,
                ChapterPage.is_orig.is_(True),
                ChapterPage.process_status_id == completed,
            )
            .correlate(Chapter)
        )

        is_horizontal_translation = Chapter.translation.has(
            Translation.default_reading_mode_id == ReadingModeEnum.HORIZONTAL.value
        )
        needs_background = and_(
            ~is_horizontal_translation,
            Chapter.background_color_map.is_(None),
        )
        has_missing_page_maps = optimized_pages.where(OptimizedPage.color_map.is_(None)).exists()

        stmt = (
            select(Chapter.id)
            .where(
                Chapter.optimization_status_id == completed,
                optimized_pages.exists(),
                or_(needs_background, has_missing_page_maps),
            )
            .order_by(Chapter.id)
        )

        return list(self.db_session.scalars(stmt))

    def system_get_chapter_by_id(self, chapter_id):
        return self.db_session.execute(select(Chapter).filter_by(chapter_id)).scalar()

    @log_runtime
    def get_chapter_by_id(
        self, 
        chapter_id: int, 
        public=True, 
        include_creator=False, 
        include_next_chapter_id = False,
        include_prev_chapter_id = False,
        include_translation = False,
        include_manga = False,
        for_update=False
    ):
        stmt = select(Chapter).where(
            Chapter.id == chapter_id,
        )

        if public:
            stmt = stmt.where(or_(
                Chapter.privacy_id == Privacy.PUBLIC.value,
                Chapter.privacy_id == Privacy.BY_LINK.value
            ))

        if for_update:
            stmt = (
                stmt.with_for_update()
                .options(selectinload(Chapter.chapter_pages).selectinload(ChapterPage.optimized_pages))
                .execution_options(populate_existing=True)
            )

        if include_creator:
            stmt = stmt.options(
                joinedload(Chapter.creator)
            )

        if include_next_chapter_id:
            stmt = stmt.options(
                undefer(Chapter.next_chapter_id)
            )

        if include_prev_chapter_id:
            stmt = stmt.options(
                undefer(Chapter.prev_chapter_id)
            )

        if include_translation:
            stmt = stmt.options(
                joinedload(Chapter.translation)
            )

        if include_manga:
            stmt = stmt.options(
                joinedload(Chapter.translation).joinedload(Translation.manga)
            )

        return self.db_session.execute(stmt).scalar_one_or_none()

    def get_chapter_by_id_from_user(self, profile, chapter_id, by_link=False):
        return self.db_session.execute(
            select(Chapter)
            .filter(
                Chapter.id == chapter_id, 
                Chapter.can_view(profile, by_link) == True
            )
        ).scalar()

    def get_translation_chapters(self, translation_id, public=True):
        stmt = (
            select(Chapter)
            .where(
                Chapter.translation_id==translation_id
            )
        )

        if public:
            stmt = stmt.where(
                Chapter.privacy_id == Privacy.PUBLIC.value
            )

        stmt = stmt.order_by(Chapter.chapter.asc(), Chapter.extra_number.asc().nulls_first())
        
        return self.db_session.execute(stmt).scalars().all()
    
    def check_chapter_with_number(self, translation_id, chapter_number, extra_number):
        return self.db_session.execute(select(select(Chapter).where(
            Chapter.translation_id==translation_id, 
            Chapter.chapter==chapter_number,
            Chapter.extra_number==extra_number
        ).exists())).scalar()
    
    def create_chapter(self, chapter: Chapter):
        self.db_session.add(chapter)
        self.flush_chapter()
        return chapter

    def flush_chapter(self):
        try:
            self.db_session.flush()
        except IntegrityError as error:
            diagnostics = getattr(error.orig, "diag", None)
            if getattr(diagnostics, "constraint_name", None) == CHAPTER_NUMBER_CONSTRAINT:
                raise ChapterWithNumberAlreadyExists() from error
            raise

    def update_chapter(self, chapter: Chapter, data: dict):
        chapter.update(data, commit=True)

        return chapter
    
    def delete_chapter(self, chapter: Chapter):
        self.db_session.delete(chapter)

    def get_last_added_chapters(self, cursor):

        q = (
            select(Chapter)
            .join(Translation, Chapter.translation_id == Translation.id)
            .join(Manga, Translation.manga_id == Manga.id)
            .where(
                Chapter.privacy_id == Privacy.PUBLIC.value,
                Translation.privacy_id == Privacy.PUBLIC.value,
                Manga.privacy_id == Privacy.PUBLIC.value,
                Manga.moderation_status_type_id == ModerationStatus.APPROVED.value,
            )
            .options(joinedload(Chapter.translation).joinedload(Translation.manga))
            .order_by(Chapter.created_at.desc())
        )

        return cursor_paginate(
            Chapter,
            self.db_session,
            q,
            cursor=cursor,
            limit=10,
            direction="desc"
        )

    def get_translation_last_chapter_number(self, translation_id):
        stmt = (
            select(func.coalesce(func.max(Chapter.chapter), 0))
            .where(Chapter.translation_id == translation_id)
        )

        return self.db_session.execute(stmt).scalar()

    def get_chapter_original_pages(self, chapter_id):
        stmt = (
            select(ChapterPage)
            .where(
                ChapterPage.chapter_id == chapter_id,
                ChapterPage.is_orig == True
            )
        )

        return self.db_session.execute(stmt).scalars().all()
