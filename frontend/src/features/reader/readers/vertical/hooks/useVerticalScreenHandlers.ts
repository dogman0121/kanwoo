import type { Chapter } from "@/types/chapter"
import { useCallback } from "react"
import type { ReaderVariantHandlers } from "../../../interfaces/reader"
import type { VerticalScreenProps } from "../components/Screen"

export default function useVerticalScreenHandlers(
    chapters: Chapter[],
    { onProgressChanged, onLoadNextChapter, onChapterReadingFinished }: ReaderVariantHandlers
): Pick<VerticalScreenProps, "onProgressChanged" | "onLoadNextChapter" | "onChapterEnd"> {
    const handleProgress = useCallback((chapterIdx: number, pageNumber: number, procent: number) => {
        const chapter = chapters[chapterIdx]
        const page = chapter?.pages?.[pageNumber]
        if (!page) return

        onProgressChanged?.({
            value: {
                chapter,
                chapterIdx,
                page,
                pageNumber,
                procent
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
        onProgressChanged: handleProgress,
        onLoadNextChapter: handleLoadNextChapter,
        onChapterEnd: handleChapterFinished
    }
}
