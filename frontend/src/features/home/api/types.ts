import type { Context as ChapterContext } from "@/features/chapter/types/chapter.type"
import type { HomePageMap, LastAddedChaptersPagination } from "../types"

export type GetHomeData = HomePageMap
export type GetHomeContext = null

export type LastAddedChaptersContext = Pick<ChapterContext, "manga" | "translation">[]
export type LastAddedChaptersResponsePagination = LastAddedChaptersPagination & {
    limit: null
}
