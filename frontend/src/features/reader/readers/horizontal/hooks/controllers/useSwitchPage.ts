"use client"

import { Chapter } from "@/types/chapter"
import Page from "@/types/chapter/page"

export type GetPageResult = {
    chapter: Chapter,
    chapterIdx: number
    page: Page
    pageIdx: number,
    endReached: boolean
}

export default function useSwitchPage({
    chapters,
    currentChapterIndex,
    currentPageNumber,
    endReached,
    disableInfinityChapter
}: {
    chapters: Chapter[]
    currentChapterIndex: number
    currentPageNumber: number
    endReached: boolean
    disableInfinityChapter: boolean
}) {
    const getNextPage = (
        chapters: Chapter[], 
        currChapterIdx: number, 
        currPageNum: number, 
        endReached: boolean
    ): GetPageResult | null => {
        const isLastPage = currPageNum == chapters[currChapterIdx].pages!.length - 1
        const hasNextChapter = currChapterIdx < chapters.length-1;

        if (!isLastPage) {
            return {
                chapter: chapters[currChapterIdx],
                chapterIdx: currChapterIdx,
                page: chapters[currChapterIdx].pages![currPageNum + 1],
                pageIdx: currPageNum + 1,
                endReached: false
            }
        } else {
            if (!endReached) {
                return {
                    chapter: chapters[currChapterIdx],
                    chapterIdx: currChapterIdx,
                    page: chapters[currChapterIdx].pages![currPageNum],
                    pageIdx: currPageNum,
                    endReached: true
                }
            } else {
                if (!disableInfinityChapter && hasNextChapter) {
                    return {
                        chapter: chapters[currChapterIdx + 1],
                        chapterIdx: currChapterIdx + 1,
                        page: chapters[currChapterIdx + 1].pages![0],
                        pageIdx: 0,
                        endReached: false
                    }
                }
            }
        }

        return null;
    }

    const getPrevPage = (
        chapters: Chapter[], 
        currChapterIdx: number, 
        currPageNum: number, 
        endReached: boolean
    ): GetPageResult | null => {
        const isFirstPage = currPageNum == 0
        const hasPrevChapter = currChapterIdx > 0;

        if (!isFirstPage) {
            if (endReached) {
                return {
                    chapter: chapters[currChapterIdx],
                    chapterIdx: currChapterIdx,
                    page: chapters[currChapterIdx].pages![currPageNum],
                    pageIdx: currPageNum,
                    endReached: false
                }
            } else {
                return {
                    chapter: chapters[currChapterIdx],
                    chapterIdx: currChapterIdx,
                    page: chapters[currChapterIdx].pages![currPageNum - 1],
                    pageIdx: currPageNum - 1,
                    endReached: false
                }
            }
        
        } else {
            if (hasPrevChapter) {
                return {
                    chapter: chapters[currChapterIdx - 1],
                    chapterIdx: currChapterIdx - 1,
                    page: chapters[currChapterIdx - 1].pages![chapters[currChapterIdx - 1].pages!.length-1],
                    pageIdx: chapters[currChapterIdx - 1].pages!.length-1,
                    endReached: true
                }
            }
        }

        return null;
    }

    const handleGetNextPage = () => {
        return getNextPage(
            chapters,
            currentChapterIndex,
            currentPageNumber,
            endReached
        )
    }

    const handleGetPrevPage = () => {
        return getPrevPage(
            chapters,
            currentChapterIndex,
            currentPageNumber,
            endReached
        )
    }

    return {
        getPrevPage: handleGetPrevPage,
        getNextPage: handleGetNextPage,
        hasNextPage: currentChapterIndex < chapters.length - 1 || !endReached,
        hasPrevPage: currentChapterIndex > 0 || currentPageNumber > 0
    }
}