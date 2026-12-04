import { act, renderHook } from "@testing-library/react"
import { MAX_CHAPTER_WIDTH } from "@/constants/reader"
import type { Chapter } from "@/types/chapter"
import type Page from "@/types/chapter/page"
import useScrollController from "@/features/reader/readers/vertical/hooks/controllers/useScrollController"
import usePageController from "@/features/reader/readers/horizontal/hooks/controllers/usePageController"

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
    const { result, rerender } = renderHook(({ endReached }) => usePageController({
        chapters,
        currentChapterIndex: 0,
        currentPageNumber: 1,
        endReached,
        infinityChapter: true
    }), { initialProps: { endReached: false } })

    expect(result.current.getNextPage()).toMatchObject({ chapterIdx: 0, pageIdx: 1, endReached: true })
    rerender({ endReached: true })
    expect(result.current.getNextPage()).toMatchObject({ chapterIdx: 1, pageIdx: 0, endReached: false })
})

test("vertical progress starts at zero and grows within the appended chapter", () => {
    jest.useFakeTimers()
    const scrollY = jest.replaceProperty(window, "scrollY", 0)
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(() => {})
    const onProgressChanged = jest.fn()
    const appendedChapters = [chapters[0], { ...chapters[1], pages: [page, page] }]
    const { result, rerender, unmount } = renderHook(
        ({ loadedChapters, readerInitialized }) => useScrollController({
            chapters: loadedChapters, readerInitialized, readingProcent: 0, onProgressChanged
        }),
        { initialProps: { loadedChapters: verticalChapters, readerInitialized: false } }
    )

    try {
        const pageHeight = 2 * Math.min(window.innerWidth, MAX_CHAPTER_WIDTH)
        const secondTop = 2 * pageHeight + 200
        const first = document.createElement("section")
        const second = document.createElement("section")
        jest.spyOn(first, "getBoundingClientRect").mockImplementation(() => ({ top: -window.scrollY }) as DOMRect)
        jest.spyOn(second, "getBoundingClientRect").mockImplementation(() => ({ top: secondTop - window.scrollY }) as DOMRect)
        result.current.chaptersRef.current.set(1, first)
        rerender({ loadedChapters: verticalChapters, readerInitialized: true })
        scrollY.replaceValue(secondTop - 100)
        result.current.chaptersRef.current.set(2, second)
        rerender({ loadedChapters: appendedChapters, readerInitialized: true })

        const scroll = (y: number) => {
            scrollY.replaceValue(y)
            act(() => {
                window.dispatchEvent(new Event("scroll"))
                jest.advanceTimersByTime(200)
            })
        }

        scroll(secondTop)
        expect(onProgressChanged).toHaveBeenLastCalledWith(1, 0, 0)
        scroll(secondTop + pageHeight)
        expect(onProgressChanged).toHaveBeenLastCalledWith(1, 1, 0.5)
    } finally {
        unmount()
        scrollTo.mockRestore()
        scrollY.restore()
        jest.useRealTimers()
    }
})

test.each([
    { progress: 0, viewportHeight: 500, expected: 100 },
    { progress: 0.25, viewportHeight: 500, expected: 740 },
    { progress: 0.95, viewportHeight: 500, expected: 2160 },
    { progress: 0.95, viewportHeight: 3000, expected: 100 }
])("restores vertical progress $progress with a viewport height of $viewportHeight", ({
    progress, viewportHeight, expected
}) => {
    const viewport = jest.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(viewportHeight)
    const scrollY = jest.replaceProperty(window, "scrollY", 0)
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(() => {})
    const { result, rerender, unmount } = renderHook(
        ({ readerInitialized }) => useScrollController({
            chapters: verticalChapters,
            readerInitialized,
            readingProcent: progress
        }),
        { initialProps: { readerInitialized: false } }
    )
    try {
        const chapter = document.createElement("section")
        jest.spyOn(chapter, "getBoundingClientRect").mockReturnValue({ top: 100 } as DOMRect)
        result.current.chaptersRef.current.set(1, chapter)
        rerender({ readerInitialized: true })

        expect(scrollTo).toHaveBeenCalledWith(0, expected)
    } finally {
        unmount()
        scrollTo.mockRestore()
        scrollY.restore()
        viewport.mockRestore()
    }
})

test("PROGRESS-001 only emits the chapter-end event after scrolling beyond the restored position", () => {
    jest.useFakeTimers()
    const scrollY = jest.replaceProperty(window, "scrollY", 0)
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation((_x, y) => scrollY.replaceValue(y ?? 0))
    const viewport = jest.spyOn(document.documentElement, "clientHeight", "get").mockReturnValue(500)
    const height = jest.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(
        4 * Math.min(window.innerWidth, MAX_CHAPTER_WIDTH) + 100
    )
    const onChapterEnd = jest.fn()
    const { result, rerender, unmount } = renderHook(
        ({ readerInitialized }) => useScrollController({
            chapters: verticalChapters,
            readerInitialized,
            readingProcent: 0.95,
            onNearDocumentEnd: onChapterEnd
        }),
        { initialProps: { readerInitialized: false } }
    )
    try {
        result.current.chaptersRef.current.set(1, document.createElement("section"))
        rerender({ readerInitialized: true })

        const emitScroll = () => act(() => {
            window.dispatchEvent(new Event("scroll"))
            jest.advanceTimersByTime(200)
        })
        emitScroll()
        expect(onChapterEnd).not.toHaveBeenCalled()

        scrollY.replaceValue(window.scrollY + 10)
        emitScroll()
        expect(onChapterEnd).toHaveBeenCalledWith(verticalChapters[0])
    } finally {
        unmount()
        scrollTo.mockRestore()
        scrollY.restore()
        viewport.mockRestore()
        height.mockRestore()
        jest.useRealTimers()
    }
})

test("preloading the next chapter does not mark the current chapter finished", () => {
    jest.useFakeTimers()
    const scrollY = jest.replaceProperty(window, "scrollY", 0)
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(() => {})
    const pageBottom = 4 * Math.min(window.innerWidth, MAX_CHAPTER_WIDTH)
    const height = jest.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(pageBottom + 100)
    const onChapterEnd = jest.fn()
    const onNearDocumentEnd = jest.fn()
    const { result, rerender, unmount } = renderHook(
        ({ readerInitialized }) => useScrollController({
            chapters: verticalChapters, readerInitialized, readingProcent: 0,
            onChapterEnd, onNearDocumentEnd
        }),
        { initialProps: { readerInitialized: false } }
    )
    try {
        result.current.chaptersRef.current.set(1, document.createElement("section"))
        rerender({ readerInitialized: true })
        const scroll = (y: number) => {
            scrollY.replaceValue(y)
            act(() => {
                window.dispatchEvent(new Event("scroll"))
                jest.advanceTimersByTime(200)
            })
        }
        scroll(pageBottom - window.innerHeight - 100)
        expect(onNearDocumentEnd).toHaveBeenCalledTimes(1)
        expect(onChapterEnd).not.toHaveBeenCalled()
        scroll(pageBottom - window.innerHeight)
        expect(onChapterEnd).toHaveBeenCalledWith(verticalChapters[0])
    } finally {
        unmount()
        scrollY.restore()
        scrollTo.mockRestore()
        height.mockRestore()
        jest.useRealTimers()
    }
})
