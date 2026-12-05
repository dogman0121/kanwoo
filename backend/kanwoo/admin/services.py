from __future__ import annotations
from typing import TYPE_CHECKING

from kanwoo.manga.dto import CreateMangaDTO, UpdateMangaDTO
from kanwoo.manga.exceptions import MangaInvalidData
from kanwoo.manga.services import MangaCRUDService
from kanwoo.profile.exceptions import ProfileNotFoundException
from kanwoo.profile.services import ProfilePublicService

from .dto import AdminMainDashboardDTO, AdminMangaCreateDTO, AdminMangaUpdateDTO
from .repositories import AdminMangaRepository, AdminProfileRepository

if TYPE_CHECKING:
    from kanwoo.report.services import ReportService
    from kanwoo.manga.services import MangaSuggestionService
    from kanwoo.moderation.services import ModerationService
    from kanwoo.main.services import FeedbackService

class AdminDashboardService:

    def __init__(
            self, 
            report_service: ReportService, 
            manga_suggestion_service: MangaSuggestionService, 
            moderation_service: ModerationService, 
            feedback_service: FeedbackService
        ):
        self.report_service = report_service
        self.manga_suggestion_service = manga_suggestion_service
        self.moderation_service = moderation_service
        self.feedback_service = feedback_service
        

    def user_get_main_dashboard(self, profile):
        manga_reports_count = self.report_service.user_get_manga_active_reports_count(profile)
        chapters_reports_count = self.report_service.user_get_chapter_active_reports_count(profile)
        manga_suggestion_count = self.manga_suggestion_service.user_get_unresolved_suggestions_count(profile)
        chapter_waiting_moderation_count = self.moderation_service.user_get_chapter_waiting_moderation_count(profile)
        manga_waiting_moderation_count = self.moderation_service.user_get_manga_waiting_moderation_count(profile)
        feedback_unread_messages_count = self.feedback_service.user_get_unread_feedback_count(profile)

        return AdminMainDashboardDTO(
            manga_reports_count=manga_reports_count,
            chapters_reports_count=chapters_reports_count,
            manga_sugesstions_count=manga_suggestion_count,
            manga_waiting_moderation_count=manga_waiting_moderation_count,
            chapter_waiting_moderation_count=chapter_waiting_moderation_count,
            feedback_messages_count=feedback_unread_messages_count
        )


class AdminMangaService:

    def __init__(
            self, 
            admin_manga_repo: AdminMangaRepository,
            manga_crud_service: MangaCRUDService,
            profile_public_service: ProfilePublicService,
        ):
        self.admin_manga_repo = admin_manga_repo
        self.manga_crud_service = manga_crud_service
        self.profile_public_service = profile_public_service


    def get_manga_list(self, actor, filter, page, per_page):
        return self.admin_manga_repo.get_manga_list(
            page, 
            per_page,
            query=filter.query, 
            statuses=filter.statuses
        )

    def user_get_manga_list(self, profile, filter, page, per_page):
        return self.admin_manga_repo.get_manga_list(page, per_page, query=filter.query, statuses=filter.statuses)

    def user_get_manga_by_slug(self, profile, manga_slug: str):
        return self.manga_crud_service.get(slug=manga_slug, system=True)

    def _validate_author(self, author_id: int | None):
        if author_id is None:
            return

        try:
            self.profile_public_service.get_profile_by_id(author_id)
        except ProfileNotFoundException as error:
            raise MangaInvalidData(detail={"author": ["Profile not found."]}) from error

    def create_manga(self, actor, data: AdminMangaCreateDTO):
        self._validate_author(data.author_id)
        create_data = CreateMangaDTO(
            name=data.name,
            description=data.description,
            type_id=data.type_id,
            status_id=data.status_id,
            adult_id=data.adult_id,
            year=data.year,
            privacy_id=data.privacy_id,
            genres_ids=data.genres_ids,
            poster=data.poster,
            background=data.background,
            slug=data.slug,
            name_translations=data.name_translations,
            promo_name=data.promo_name,
            promo_logo=data.promo_logo,
            promo_background=data.promo_background,
        )
        return self.manga_crud_service.create(actor.id, data.author_id, create_data)

    def update_manga(self, actor, manga_slug: str, data: AdminMangaUpdateDTO):
        manga = self.user_get_manga_by_slug(actor, manga_slug)
        if data.change_author:
            self._validate_author(data.author_id)

        update_data = UpdateMangaDTO(
            slug=data.slug,
            name=data.name,
            description=data.description,
            type_id=data.type_id,
            status_id=data.status_id,
            adult_id=data.adult_id,
            year=data.year,
            privacy_id=data.privacy_id,
            name_translations=data.name_translations,
            genres_ids=data.genres_ids,
            poster=data.poster,
            background=data.background,
            poster_action=data.poster_action,
            background_action=data.background_action,
            promo_name=data.promo_name,
            promo_logo=data.promo_logo,
            promo_background=data.promo_background,
            promo_name_action=data.promo_name_action,
            promo_logo_action=data.promo_logo_action,
            promo_background_action=data.promo_background_action,
        )
        return self.manga_crud_service.update(
            manga,
            update_data,
            change_author=data.change_author,
            author_id=data.author_id,
        )


class AdminProfileService:
    
    def __init__(
        self,
        admin_profile_repo: AdminProfileRepository
    ):
        self.admin_profile_repo = admin_profile_repo

    def user_get_profiles_list(self, profile, filter, page, per_page):
        return self.admin_profile_repo.get_profiles_list(page, per_page, query=filter.query)