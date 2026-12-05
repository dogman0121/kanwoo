from kanwoo.chapter.models import Chapter
from kanwoo.chapter.permissions import ChapterPolicy
from kanwoo.manga.models import Manga
from kanwoo.manga.permissions import MangaPolicy
from kanwoo.profile.models import Profile
from kanwoo.profile.permissions import ProfilePolicy
from kanwoo.translation.models import Translation
from kanwoo.translation.permissions import TranslationPolicy
from kanwoo.permissions import ADMIN_ROLE


class StudioChapterPolicy:
    def __init__(self, policy: ChapterPolicy):
        self._policy = policy

    def can_edit(self, profile: Profile, chapter: Chapter) -> bool:
        return self._policy.can_edit(profile, chapter)


class StudioMangaPolicy:
    def __init__(self, policy: MangaPolicy):
        self._policy = policy

    def can_create(self, creator_profile: Profile, author_profile: Profile) -> bool:
        return self._policy.can_create(creator_profile, author_profile)

    def can_edit(self, profile: Profile, manga: Manga) -> bool:
        return self._policy.can_edit(profile, manga)

    def can_create_translation(self, actor: Profile, manga: Manga, official: bool = False) -> bool:
        return self._policy.can_create_translation(actor, manga, official=official)


class StudioProfilePolicy:
    def __init__(self, policy: ProfilePolicy):
        self._policy = policy

    def can_view(self, actor: Profile, profile: Profile):
        if actor.role >= ADMIN_ROLE: return True

        return actor.id == profile.id

    def can_edit(self, actor: Profile, profile: Profile) -> bool:
        return self._policy.can_edit(actor, profile)

    def can_delete(self, actor: Profile, profile: Profile) -> bool:
        return self._policy.can_delete(actor, profile)

    def can_create_manga(self, actor: Profile, profile: Profile) -> bool:
        if actor.role >= ADMIN_ROLE: return True

        return actor.id == profile.id

    def can_create_translation(self, actor: Profile, profile: Profile) -> bool:
        if actor.role >= ADMIN_ROLE: return True
        
        return actor.id == profile.id


class StudioTranslationPolicy:
    def __init__(self, policy: TranslationPolicy):
        self._policy = policy

    def can_view(self, profile: Profile, translation: Translation) -> bool:
        return self._policy.can_view(profile, translation)

    def can_edit(self, profile: Profile, translation: Translation) -> bool:
        if profile.role >= ADMIN_ROLE: return True
        
        return self._policy.can_edit(profile, translation)

    def can_view_chapters(self, profile: Profile, translation: Translation) -> bool:
        if profile.role >= ADMIN_ROLE: return True

        return translation.creator_id == profile.id

    def can_create_chapters(self, profile: Profile, translation: Translation) -> bool:
        if profile.role >= ADMIN_ROLE: return True
        
        return translation.creator_id == profile.id