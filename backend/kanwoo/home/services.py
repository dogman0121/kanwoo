from kanwoo.exceptions import ApiBadRequest
from kanwoo.manga.services import MangaCategoryService, MangaPromoService
from kanwoo.chapter.services.chapter_public import ChapterPublicService
from kanwoo.profile.entity import AnonymousProfile
from kanwoo.reading_progress.services import ReadingBookmarkService

from .dto import (
    HeroBlockDTO,
    HeroMangaDetailDTO,
    HomeMapItemDTO,
    LastAddedChaptersDTO,
    ReadingProgressDTO,
)
from .entities import HeroBlockType, HomeBlockType, HashBody


HOME_MAP = [
    HomeMapItemDTO(HomeBlockType.HERO, HashBody(HomeBlockType.HERO, "hero").encode(), "Главное"),
    HomeMapItemDTO(
        HomeBlockType.READING_PROGRESSES,
        HashBody(HomeBlockType.READING_PROGRESSES, "reading_progresses").encode(),
        "Продолжить чтение",
    ),
    HomeMapItemDTO(
        HomeBlockType.MANGA_LIST,
        HashBody(HomeBlockType.MANGA_LIST, "under_100_chapters").encode(),
        "До 100 глав",
    ),
    HomeMapItemDTO(
        HomeBlockType.MANGA_LIST,
        HashBody(HomeBlockType.MANGA_LIST, "collection:26").encode(),
        "Премия Manga Taisho 2026",
    ),
    HomeMapItemDTO(HomeBlockType.POSTS_LIST, HashBody(HomeBlockType.POSTS_LIST, "newest").encode(), "Посты"),
    HomeMapItemDTO(HomeBlockType.COLLECTIONS_LIST, HashBody(HomeBlockType.COLLECTIONS_LIST, "newest").encode(), "Коллекции"),
    HomeMapItemDTO(
        HomeBlockType.LAST_ADDED_CHAPTERS,
        HashBody(HomeBlockType.LAST_ADDED_CHAPTERS, "last_added_chapters").encode(),
        "Обновления глав",
    ),
]


class HomeService:
    def __init__(
        self,
        reading_bookmark_service: ReadingBookmarkService,
        chapter_public_service: ChapterPublicService,
        manga_category_service: MangaCategoryService,
        manga_promo_service: MangaPromoService,
        collection_service,
        post_public_service,
        post_context_service,
    ):
        self.collection_service = collection_service
        self.post_public_service = post_public_service
        self.post_context_service = post_context_service
        self.bookmark_service = reading_bookmark_service
        self.chapter_public_service = chapter_public_service
        self.manga_category_service = manga_category_service
        self.manga_promo_service = manga_promo_service

    def get_home_map(self, actor):
        return HOME_MAP

    def get_block_by_hash(self, actor, hash):
        try:
            hash_body = HashBody.decode(hash)
        except ValueError as exc:
            raise ApiBadRequest(detail={"hash": ["Invalid hash."]}) from exc
        if not any(item.hash == hash for item in HOME_MAP):
            raise ApiBadRequest(detail={"hash": ["Unknown home block."]})

        handlers = {
            HomeBlockType.COLLECTIONS_LIST: self.get_collections_list,
            HomeBlockType.POSTS_LIST: self.get_posts_list,
            HomeBlockType.HERO: self.get_hero_blocks,
            HomeBlockType.MANGA_LIST: self.get_manga_list,
            HomeBlockType.READING_PROGRESSES: self.get_reading_progress,
            HomeBlockType.LAST_ADDED_CHAPTERS: self.get_last_added_chapters,
        }
        return hash_body.type, handlers[hash_body.type](actor, hash_body.uid)

    def get_collections_list(self, actor, uid: str):
        return self.collection_service.get_public_collections(limit=16)

    def get_posts_list(self, actor, uid: str):
        posts, _, _, _ = self.post_public_service.get_posts(actor, limit=16)
        contexts = self.post_context_service.get_many(actor, posts)
        return [{"data": post, "context": context} for post, context in zip(posts, contexts, strict=True)]

    def get_hero_blocks(self, actor, uid: str):
        manga, _ = self.manga_promo_service.get_manga_with_promo(page_size=-1)
        return [
            HeroBlockDTO(
                type=HeroBlockType.MANGA,
                detail=HeroMangaDetailDTO(
                    link=f"/manga/{block.slug}",
                    logo_url=str(block.promo_logo),
                    background_url=str(block.promo_background),
                    name_url=str(block.promo_name),
                ),
            ) for block in manga
        ]

    def get_manga_list(self, actor, uid: str):
        if uid.startswith("collection:"):
            collection_id = int(uid.removeprefix("collection:"))
            return self.collection_service.get_public_collection_manga(collection_id)

        handlers = {
            "under_100_chapters": self.manga_category_service.get_under_100_chapters_manga,
            "newest": self.manga_category_service.get_newest_manga,
            "ended": self.manga_category_service.get_ended_manga,
            "most_viewed": self.manga_category_service.get_most_viewed_manga,
        }
        return handlers[uid]()

    def get_reading_progress(self, actor, uid: str):
        if actor is None or isinstance(actor, AnonymousProfile):
            return []
        return [
            ReadingProgressDTO(
                id=bookmark.id,
                page=bookmark.page_number,
                procent=bookmark.procent,
                chapter=bookmark.chapter,
                manga=bookmark.manga,
            ) for bookmark in self.bookmark_service.get_reading_bookmarks(actor)
        ]

    def get_last_added_chapters(self, actor, uid: str):
        chapters, cursor, has_more = self.chapter_public_service.get_last_added_chapters()
        return LastAddedChaptersDTO(
            chapters=chapters,
            pagination={"cursor": cursor, "has_more": has_more},
        )
