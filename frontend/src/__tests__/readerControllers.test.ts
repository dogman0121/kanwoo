import { act, renderHook } from "@testing-library/react"
import { MAX_CHAPTER_WIDTH } from "@/constants/reader"
import type { Chapter } from "@/types/chapter"
import type Page from "@/types/chapter/page"
import useScrollController from "@/features/reader/readers/vertical/hooks/controllers/useScrollController"
import useSwitchPage from "@/features/reader/readers/horizontal/hooks/controllers/useSwitchPage"

const page = { width: 100, height: 200 } as Page
const chapters = [
    { id: 1, pages: [page, page] },
    { id: 2, pages: [page] }
] as Chapter[]
const verticalChapters = chapters.slice(0, 1)

test("vertical reading restores the saved progress once after initialization", () => {
    jest.useFakeTimers()
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(() => {})
    const { result, rerender, unmount } = renderHook(
        ({ readerInitialized, readingProcent }) => useScrollController({
            chapters: verticalChapters,
            readerInitialized,
            readingProcent
        }),
        { initialProps: { readerInitialized: false, readingProcent: 0 } }
    )
    try {
        result.current.chaptersRef.current.set(1, document.createElement("section"))
        act(() => jest.advanceTimersToNextFrame())
        expect(scrollTo).not.toHaveBeenCalled()

        rerender({ readerInitialized: true, readingProcent: 0.25 })
        act(() => jest.advanceTimersToNextFrame())
        expect(scrollTo).toHaveBeenCalledWith(0, Math.min(window.innerWidth, MAX_CHAPTER_WIDTH))

        rerender({ readerInitialized: true, readingProcent: 0.5 })
        act(() => jest.advanceTimersToNextFrame())
        expect(scrollTo).toHaveBeenCalledTimes(1)
    } finally {
        unmount()
        scrollTo.mockRestore()
        jest.useRealTimers()
    }
})

test("horizontal paging uses the supplied position and chapter end state", () => {
    const { result, rerender } = renderHook(({ endReached }) => useSwitchPage({
        chapters,
        currentChapterIndex: 0,
        currentPageNumber: 1,
        endReached,
        disableInfinityChapter: false
    }), { initialProps: { endReached: false } })

    expect(result.current.getNextPage()).toMatchObject({ chapterIdx: 0, pageIdx: 1, endReached: true })
    rerender({ endReached: true })
    expect(result.current.getNextPage()).toMatchObject({ chapterIdx: 1, pageIdx: 0, endReached: false })
})
