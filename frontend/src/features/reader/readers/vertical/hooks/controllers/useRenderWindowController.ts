"use client"

import { useEffect, useMemo } from "react"
import type { Chapter } from "@/types/chapter"
import usePageLoader from "@/features/reader/hooks/usePageLoader"

// The end index is exclusive, like Array.slice.
export type PageRenderRange = { start: number, end: number }

export default function useRenderWindowController(
    chapters: Chapter[],
    currentChapterIndex: number,
    currentPageNumber: number
) {
    const pageLoader = usePageLoader()
    const pageStarts = useMemo(() => {
        const starts = [0]
        for (const chapter of chapters) {
            starts.push(starts[starts.length - 1] + (chapter.pages?.length ?? 0))
        }
        return starts
    }, [chapters])

    const currentPage = (pageStarts[currentChapterIndex] ?? 0) + currentPageNumber

    useEffect(() => {
        if (!pageLoader) return
        for (let index = Math.max(0, currentChapterIndex - 1); index <= Math.min(chapters.length - 1, currentChapterIndex + 1); index++) {
            pageLoader.preloadPages(
                chapters[index].id,
                currentPage - 2 - pageStarts[index],
                currentPage + 4 - pageStarts[index]
            )
        }
    }, [chapters, currentChapterIndex, currentPage, pageStarts, pageLoader])

    const getChapterRenderProps = (chapterIndex: number) => {
        const pageCount = chapters[chapterIndex].pages?.length ?? 0
        const start = pageStarts[chapterIndex]
        return {
            disableRender: Math.abs(chapterIndex - currentChapterIndex) > 1,
            pageRenderRange: {
                start: Math.min(pageCount, Math.max(0, currentPage - 2 - start)),
                end: Math.max(0, Math.min(pageCount, currentPage + 4 - start))
            }
        }
    }

    return { getChapterRenderProps }
}
