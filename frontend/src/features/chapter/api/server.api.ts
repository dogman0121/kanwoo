import { serverFetch } from "@/lib/fetch/server-fetch.util"
import { GetChapterPageResponseData, GetChapterPageResponseMetadata, GetChapterPageResponsePagination } from "./types"
import { PageMetadata } from "@/lib/types/PageMetadata.type"
import { ChapterInfo } from "../types/chapter.type"
import { ChapterContext } from "../types"

export const chapterServerApi = {

    getChapterMetadata: async (chapterID: number) => {
        return serverFetch.get<PageMetadata>(`/chapters/${chapterID}/metadata`)
    },

    getChapterPage: async (chapterId: number) => {
        const result = await serverFetch.get<
            GetChapterPageResponseData, 
            GetChapterPageResponseMetadata, 
            null, 
            GetChapterPageResponsePagination
        >(`/chapters/${chapterId}/pages/main`)

        return result
    },
    getChapter: async (chapterId: number) => {
        const result = await serverFetch.get<ChapterInfo, null, ChapterContext>(`/chapters/${chapterId}`)

        return result
    },
}
