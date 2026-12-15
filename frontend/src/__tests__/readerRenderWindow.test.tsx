import { act, fireEvent, render, renderHook, screen } from "@testing-library/react"
import { Provider } from "react-redux"
import { makeStore } from "@/lib/state/store"
import type { Chapter } from "@/types/chapter"
import type Page from "@/types/chapter/page"
import ReaderPage from "@/features/reader/components/ReaderPage"
import ChapterBlock from "@/features/reader/readers/vertical/components/ChapterBlock"
import useRenderWindowController from "@/features/reader/readers/vertical/hooks/controllers/useRenderWindowController"
import usePageLoader from "@/features/reader/hooks/usePageLoader"
import PageLoader from "@/features/reader/lib/page-loader"
import { ReaderMode } from "@/features/types/reader-mode"
import useScrollController from "@/features/reader/readers/vertical/hooks/controllers/useScrollController"
import useDynamicLightController from "@/features/reader/hooks/controllers/useDynamicLightController"
import { MAX_CHAPTER_WIDTH } from "@/constants/reader"
import VerticalScreen from "@/features/reader/readers/vertical/components/Screen"
import { addChapter, initReader, setCurrentChapterIndex, setCurrentPageNumber } from "@/features/reader/states/reader/slice"

jest.mock("@/features/reader/hooks/usePageLoader")
jest.mock("next/image", () => ({
    __esModule: true,
    default: (props: React.ComponentProps<"img">) => <img {...props} />
}))
jest.mock("@/features/reader/components/ChapterFooterInner", () => ({
    __esModule: true,
    default: ({ chapter }: { chapter: Chapter }) => <div data-testid={`footer-${chapter.id}`}>Footer</div>
}))

const chapters = Array.from({ length: 5 }, (_, chapterIndex) => ({
    id: chapterIndex + 1,
    pages: Array.from({ length: 8 }, (_, pageIndex) => ({
        uuid: `${chapterIndex}-${pageIndex}`, link: `/page-${chapterIndex}-${pageIndex}.webp`,
        width: 100, height: 200, color_map: "AQID", orig_filename: "page.webp"
    } as Page))
} as Chapter))

beforeEach(() => {
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: jest.fn(() => "blob:map") })
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: jest.fn() })
    jest.mocked(usePageLoader).mockReturnValue(undefined)
})

afterEach(() => jest.restoreAllMocks())

test.each([
    { page: 0, previous: { start: 6, end: 8 }, current: { start: 0, end: 4 }, next: { start: 0, end: 0 } },
    { page: 6, previous: { start: 8, end: 8 }, current: { start: 4, end: 8 }, next: { start: 0, end: 2 } },
])("the render window at page $page crosses chapter boundaries", ({ page, previous, current, next }) => {
    const { result } = renderHook(() => useRenderWindowController(chapters, 2, page))
    expect(result.current.getChapterRenderProps(0).disableRender).toBe(true)
    expect(result.current.getChapterRenderProps(4).disableRender).toBe(true)
    expect(result.current.getChapterRenderProps(1)).toEqual({ disableRender: false, pageRenderRange: previous })
    expect(result.current.getChapterRenderProps(2)).toEqual({ disableRender: false, pageRenderRange: current })
    expect(result.current.getChapterRenderProps(3)).toEqual({ disableRender: false, pageRenderRange: next })
})

function Window({ chapterIndex, pageNumber }: { chapterIndex: number, pageNumber: number }) {
    const { getChapterRenderProps } = useRenderWindowController(chapters, chapterIndex, pageNumber)
    return chapters.map((chapter, index) => <ChapterBlock
        key={chapter.id} chapter={chapter} {...getChapterRenderProps(index)}
    />)
}

test("only six full images mount, distant chapters have no pages or footer, and scrolling back restores them", () => {
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 500, height: 100 } as DOMRect)
    const preloadPages = jest.fn()
    const addLoadingCallback = jest.fn()
    const loader = {
        preloadPages, addLoadingCallback, removeLoadingCallback: jest.fn(),
        getPageImageUrlByUUID: jest.fn((uuid: string) => `blob:${uuid}`)
    }
    jest.mocked(usePageLoader).mockReturnValue(loader as unknown as PageLoader)
    const store = makeStore()
    const { rerender } = render(<Provider store={store}><Window chapterIndex={2} pageNumber={6} /></Provider>)
    expect(screen.getAllByAltText("Страница")).toHaveLength(6)
    expect(screen.queryByTestId("footer-1")).toBeNull()
    expect(screen.queryByTestId("footer-5")).toBeNull()
    expect(screen.getAllByText("Footer")).toHaveLength(3)
    expect(screen.getAllByAltText("Страница").map(image => image.getAttribute("src"))).toEqual([
        "blob:2-4", "blob:2-5", "blob:2-6", "blob:2-7", "blob:3-0", "blob:3-1"
    ])
    expect(preloadPages).toHaveBeenCalledWith(4, -4, 2)
    expect(addLoadingCallback).not.toHaveBeenCalled()

    rerender(<Provider store={store}><Window chapterIndex={0} pageNumber={0} /></Provider>)
    expect(screen.getAllByAltText("Страница")).toHaveLength(4)
    expect(screen.getByTestId("footer-1")).toBeTruthy()
    expect(screen.queryByTestId("footer-4")).toBeNull()
})

test("disabled pages keep a map even after an original has loaded, and release their subscription", () => {
    const loader = {
        getPageImageUrlByUUID: jest.fn(() => undefined),
        addLoadingCallback: jest.fn(), removeLoadingCallback: jest.fn()
    }
    jest.mocked(usePageLoader).mockReturnValue(loader as unknown as PageLoader)
    const store = makeStore()
    const page = chapters[0].pages![0]
    const { rerender, container } = render(<Provider store={store}><ReaderPage page={page} /></Provider>)
    expect(loader.addLoadingCallback).toHaveBeenCalledTimes(1)
    rerender(<Provider store={store}><ReaderPage page={page} disableRender /></Provider>)
    expect(loader.removeLoadingCallback).toHaveBeenCalledTimes(1)
    expect(screen.getByRole("img", { name: "Страница загружается" })).toBeTruthy()
    expect(screen.queryByAltText("Страница")).toBeNull()
    expect(container.firstElementChild?.getAttribute("style")).toContain("aspect-ratio: 100 / 200")

    const cachedLoader = { ...loader, getPageImageUrlByUUID: jest.fn(() => "blob:original") }
    jest.mocked(usePageLoader).mockReturnValue(cachedLoader as unknown as PageLoader)
    rerender(<Provider store={store}><ReaderPage page={page} /></Provider>)
    fireEvent.load(screen.getByAltText("Страница"))
    expect(screen.queryByRole("img", { name: "Страница загружается" })).toBeNull()
    rerender(<Provider store={store}><ReaderPage page={page} disableRender /></Provider>)
    expect(screen.getByRole("img", { name: "Страница загружается" })).toBeTruthy()
    expect(screen.queryByAltText("Страница")).toBeNull()
})

test("a disabled chapter reserves all page proportions and the measured footer height", () => {
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 320, height: 150 } as DOMRect)
    const store = makeStore()
    const chapter = { ...chapters[0], pages: [
        { ...chapters[0].pages![0], width: 100, height: 200 },
        { ...chapters[0].pages![1], width: 200, height: 100 },
    ] }
    const { container, rerender } = render(<Provider store={store}><ChapterBlock chapter={chapter} /></Provider>)
    rerender(<Provider store={store}><ChapterBlock chapter={chapter} disableRender /></Provider>)
    const root = container.firstElementChild!
    const placeholder = root.firstElementChild!.firstElementChild!
    expect(getComputedStyle(placeholder).aspectRatio.replace(/\s/g, "")).toBe("1/2.5")
    expect(getComputedStyle(placeholder).maxWidth).toBe(`${MAX_CHAPTER_WIDTH}px`)
    expect(getComputedStyle(root.lastElementChild!).height).toBe("150px")
    expect(screen.queryAllByRole("img")).toHaveLength(0)
    expect(screen.queryByText("Footer")).toBeNull()
})

test("the loader preloads across chapters without changing progress or duplicating queued and cached pages", () => {
    jest.useFakeTimers()
    const loader = new PageLoader({ preloadBeforeSize: 1, preloadAfterSize: 2, maxRetries: 2 })
    try {
        loader.initialize({ mode: ReaderMode.ANONYMUS, chapterID: 1, pages: chapters[0].pages! })
        loader.addChapter(2, chapters[1].pages!)
        loader.setPage(1, 7)
        loader.blobCache.set(chapters[1].pages![0].uuid, new Blob())
        const queued = loader.tasks.size()
        loader.preloadPages(2, -3, 3)
        expect(loader.tasks.size()).toBe(queued + 2)
        loader.preloadPages(2, 0, 3)
        expect(loader.tasks.size()).toBe(queued + 2)
        expect(loader.currChapterID).toBe(1)
        expect(loader.currPageNumber).toBe(7)
    } finally {
        loader.destroy()
        jest.clearAllTimers()
        jest.useRealTimers()
    }
})

test("inactive footers are remeasured after a container width change", () => {
    let width = 640
    let footerHeight = 100
    const observers: { callback: () => void, targets: Element[] }[] = []
    class Observer {
        targets: Element[] = []
        constructor(callback: () => void) { observers.push({ callback, targets: this.targets }) }
        observe(element: Element) { this.targets.push(element) }
        disconnect() {}
    }
    const original = globalThis.ResizeObserver
    globalThis.ResizeObserver = Observer as unknown as typeof ResizeObserver
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(() => ({ width, height: footerHeight }) as DOMRect)
    try {
        const { container } = render(<Provider store={makeStore()}><ChapterBlock chapter={chapters[0]} disableRender /></Provider>)
        const root = container.firstElementChild!
        expect(getComputedStyle(root.lastElementChild!).height).toBe("100px")
        width = 320
        footerHeight = 180
        act(() => observers.find(observer => observer.targets.includes(root))!.callback())
        expect(getComputedStyle(root.lastElementChild!).height).toBe("180px")
        expect(screen.queryByText("Footer")).toBeNull()
    } finally {
        globalThis.ResizeObserver = original
    }
})

test("placeholder pages do not retain dynamic light resize observers", () => {
    const observe = jest.fn()
    const disconnect = jest.fn()
    const original = globalThis.ResizeObserver
    globalThis.ResizeObserver = class {
        observe = observe
        disconnect = disconnect
    } as unknown as typeof ResizeObserver
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 500 } as DOMRect)
    const imageRef = { current: document.createElement("div") }
    try {
        const { result, rerender, unmount } = renderHook(
            ({ active }) => useDynamicLightController(imageRef, Infinity, active),
            { initialProps: { active: true }, wrapper: ({ children }) => <Provider store={makeStore()}>{children}</Provider> }
        )
        expect(result.current.enabled).toBe(true)
        expect(observe).toHaveBeenCalledTimes(1)
        rerender({ active: false })
        expect(result.current.enabled).toBe(false)
        expect(disconnect).toHaveBeenCalledTimes(1)
        expect(observe).toHaveBeenCalledTimes(1)
        unmount()
    } finally {
        globalThis.ResizeObserver = original
    }
})

test("the vertical screen moves its render window after a real scroll progress event", () => {
    jest.useFakeTimers()
    const scrollY = jest.replaceProperty(window, "scrollY", 0)
    jest.spyOn(window, "scrollTo").mockImplementation(() => {})
    const chapterHeight = 8 * 2 * Math.min(window.innerWidth, MAX_CHAPTER_WIDTH)
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function(this: HTMLElement) {
        const siblings = Array.from(this.parentElement?.children ?? [])
        const index = siblings.length === chapters.length + 1 ? siblings.indexOf(this) : 0
        return { width: 500, height: 100, top: index * (chapterHeight + 100) - window.scrollY } as DOMRect
    })
    jest.mocked(usePageLoader).mockReturnValue({
        preloadPages: jest.fn(), getPageImageUrlByUUID: (uuid: string) => `blob:${uuid}`,
        addLoadingCallback: jest.fn(), removeLoadingCallback: jest.fn()
    } as unknown as PageLoader)
    const store = makeStore()
    store.dispatch(initReader({ chapter: { data: chapters[0] }, pageNumber: 0, procent: 0 }))
    chapters.slice(1).forEach(chapter => store.dispatch(addChapter({ data: chapter })))
    const progress = jest.fn((chapterIndex: number, pageNumber: number) => {
        store.dispatch(setCurrentChapterIndex(chapterIndex))
        store.dispatch(setCurrentPageNumber(pageNumber))
    })
    const { unmount } = render(<Provider store={store}><VerticalScreen
        chapters={chapters} infinityChapter onProgressChanged={progress}
        onChapterEnd={() => {}} onLoadNextChapter={() => {}}
    /></Provider>)
    try {
        expect(screen.getAllByAltText("Страница")).toHaveLength(4)
        scrollY.replaceValue(chapterHeight + 100)
        act(() => {
            window.dispatchEvent(new Event("scroll"))
            jest.advanceTimersByTime(200)
        })
        expect(progress).toHaveBeenLastCalledWith(1, 0, 0)
        expect(screen.getAllByAltText("Страница")).toHaveLength(6)
        expect(screen.getAllByAltText("Страница").map(image => image.getAttribute("src"))).toContain("blob:1-0")
        expect(screen.getAllByText("Footer")).toHaveLength(3)
    } finally {
        unmount()
        scrollY.restore()
        jest.useRealTimers()
    }
})

test("scroll lookup handles exact page and chapter boundaries and clamps positions before the reader", () => {
    jest.useFakeTimers()
    const scrollY = jest.replaceProperty(window, "scrollY", 0)
    jest.spyOn(window, "scrollTo").mockImplementation(() => {})
    const onProgressChanged = jest.fn()
    const loadedChapters = chapters.slice(0, 2).map(chapter => ({ ...chapter, pages: chapter.pages!.slice(0, 2) }))
    const pageHeight = 2 * Math.min(window.innerWidth, MAX_CHAPTER_WIDTH)
    const tops = [100, 100 + 2 * pageHeight + 150]
    const { result, rerender, unmount } = renderHook(({ initialized }) => useScrollController({
        chapters: loadedChapters, readerInitialized: initialized, readingProcent: 0, onProgressChanged
    }), { initialProps: { initialized: false } })
    try {
        loadedChapters.forEach((chapter, index) => {
            const element = document.createElement("section")
            jest.spyOn(element, "getBoundingClientRect").mockImplementation(() => ({ top: tops[index] - window.scrollY }) as DOMRect)
            result.current.chaptersRef.current.set(chapter.id, element)
        })
        rerender({ initialized: true })
        const scroll = (y: number) => {
            scrollY.replaceValue(y)
            act(() => {
                window.dispatchEvent(new Event("scroll"))
                jest.advanceTimersByTime(200)
            })
        }
        scroll(50)
        expect(onProgressChanged).toHaveBeenLastCalledWith(0, 0, 0)
        scroll(tops[0] + pageHeight)
        expect(onProgressChanged).toHaveBeenLastCalledWith(0, 1, 0.5)
        scroll(tops[1])
        expect(onProgressChanged).toHaveBeenLastCalledWith(1, 0, 0)
    } finally {
        unmount()
        scrollY.restore()
        jest.useRealTimers()
    }
})
