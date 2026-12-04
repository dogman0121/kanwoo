import type { Chapter } from "@/types/chapter"
import { useCallback } from "react"
import type { ReaderVariantHandlers } from "../../../interfaces/reader"
import type { HorizontalScreenProps } from "../components/Screen"

export default function useHorizontalScreenHandlers(
    chapters: Chapter[],
    { onProgressChanged, onLoadNextChapter, onChapterReadingFinished }: ReaderVariantHandlers
): Pick<HorizontalScreenProps, "onPageChanged" | "onLoadNextChapter" | "onChapterFinished"> {
    const handleProgress = useCallback((chapterIdx: number, pageNumber: number) => {
        const chapter = chapters[chapterIdx]
        const pages = chapter?.pages
        if (!pages) return

        const page = pages[pageNumber]
        if (!page) return

        onProgressChanged?.({
            value: {
                chapter,
                chapterIdx,
                page,
                pageNumber,
                procent: pageNumber / pages.length
            }
        })
    }, [chapters, onProgressChanged])

    const handleLoadNextChapter = useCallback((chapter: Chapter) => {
        return onLoadNextChapter?.({ value: { chapter } })
    }, [onLoadNextChapter])

    const handleChapterFinished = useCallback((chapter: Chapter) => {
        onChapterReadingFinished?.({ value: { chapter } })
    }, [onChapterReadingFinished])

    return {
        onPageChanged: handleProgress,
        onLoadNextChapter: handleLoadNextChapter,
        onChapterFinished: handleChapterFinished
    }
}
