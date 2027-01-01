import type { Collection } from "@/types/collection"
import type { Post, PostContext } from "@/types/post/post"
import type { ChapterShort } from "@/features/chapter/types/chapter.type"
import type { MangaShort } from "@/features/manga/types"

export type HeroBlockMangaDetail = {
    slug: string
    logo: string,
    name: string,
    background: string,
}

export enum HeroBlockType {
    MANGA = "manga",
    READING_PROGRESS = "progress",
    AD = "ad",
    MESSAGE = "message"
}

export type HeroBlockManga = {
    type: HeroBlockType.MANGA,
    detail: HeroBlockMangaDetail
}

export type HeroBlockData = HeroBlockManga

export type HeroBlock = {
    data: HeroBlockData[]
}

export type CollectionsListBlock = { data: Collection[] }
export type PostsListBlock = { data: { data: Post, context: PostContext }[] }

export type MangaListBlock = {
    data: MangaShort[]
}

export type ReadingProgressesBlock = {
    data: {
        id: number,
        page: number,
        procent: number,
        chapter: HomeChapterMini,
        manga: MangaShort
    }[]
}

export type HomeChapterMini = Pick<ChapterShort, "id" | "name" | "chapter" | "created_at">

export type HomeChapter = HomeChapterMini & {
    manga: MangaShort
}

export type LastAddedChaptersPagination = {
    cursor: Record<string, unknown> | null,
    has_more: boolean
}

export type LastAddedChaptersData = {
    chapters: HomeChapter[],
    pagination: LastAddedChaptersPagination
}

export type LastAddedChaptersBlock = {
    data: LastAddedChaptersData
}

export type HomeBlockData = HeroBlock | ReadingProgressesBlock | MangaListBlock | LastAddedChaptersBlock | CollectionsListBlock | PostsListBlock

export enum HomeMapItemType {
    MANGA_LIST = "manga_list",
    HERO = "hero",
    READING_PROGRESSES = "reading_progresses",
    LAST_ADDED_CHAPTERS = "last_added_chapters",
    POSTS_LIST = "posts_list",
    COLLECTIONS_LIST = "collections_list"
}

export type HomeMapItem = {
    type: HomeMapItemType,
    hash: string,
    title: string
}

export type HomePageMap = HomeMapItem[]
