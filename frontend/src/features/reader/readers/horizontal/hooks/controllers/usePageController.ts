import type { Chapter } from "@/types/chapter"

export default function usePageController({
    chapters,
    currentChapterIndex,
    currentPageNumber,
    endReached,
    infinityChapter
}: {
    chapters: Chapter[]
    currentChapterIndex: number
    currentPageNumber: number
    endReached: boolean
    infinityChapter: boolean
}) {
    const currentChapter = chapters[currentChapterIndex]
    const wasLastPage = currentPageNumber === (currentChapter?.pages?.length ?? 0) - 1
    const pageAt = (chapterIdx: number, pageIdx: number, atEnd = false) => {
        const chapter = chapters[chapterIdx]
        const page = chapter?.pages?.[pageIdx]
        return page && { chapter, chapterIdx, page, pageIdx, endReached: atEnd }
    }

    const getNextPage = () => {
        if (endReached) return infinityChapter ? pageAt(currentChapterIndex + 1, 0) : undefined
        if (wasLastPage) return pageAt(currentChapterIndex, currentPageNumber, true)
        return pageAt(currentChapterIndex, currentPageNumber + 1)
    }
    const getPrevPage = () => {
        if (endReached) return pageAt(currentChapterIndex, currentPageNumber)
        if (currentPageNumber > 0) return pageAt(currentChapterIndex, currentPageNumber - 1)
        const previousIndex = currentChapterIndex - 1
        return pageAt(previousIndex, (chapters[previousIndex]?.pages?.length ?? 0) - 1, true)
    }

    const chapterOffset = chapters.slice(0, currentChapterIndex)
        .reduce((offset, chapter) => offset + (chapter.pages?.length ?? 0) + 1, 0)

    return {
        currentChapter,
        slideIndex: chapterOffset + currentPageNumber + Number(endReached),
        getNextPage,
        getPrevPage,
        hasNextPage: Boolean(getNextPage()),
        hasPrevPage: Boolean(getPrevPage())
    }
}
