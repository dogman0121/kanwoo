import { act, fireEvent, render, screen } from "@testing-library/react"
import { Provider } from "react-redux"
import { makeStore } from "@/lib/state/store"
import VerticalScreen from "@/features/reader/readers/vertical/components/Screen"
import useToggleAutoScrollOnSpace from "@/features/reader/hooks/useToggleAutoScrollOnSpace"
import { initReader } from "@/features/reader/states/reader/slice"
import { selectAutoScrollEnabled, selectAutoScrollRunning, selectNavOpen, setNavOpen, setReadingSettingsOpen, startAutoScroll, stopAutoScroll } from "@/features/reader/states/ui/slice"
import { useAppSelector, useAppDispatch } from "@/lib/state/hooks"
import HorizontalScreen from "@/features/reader/readers/horizontal/components/Screen"
import { AUTO_SCROLL_PAGE_INTERVAL_MS } from "@/constants/reader"
import { addChapter, setCurrentChapterIndex, setCurrentPageNumber } from "@/features/reader/states/reader/slice"
import { selectChapters } from "@/features/reader/states/reader/selectors"
import ReaderSnackbar from "@/features/reader/components/ReaderSnackbar"
import useReaderSnackbarController from "@/features/reader/hooks/controllers/useReaderSnackbarController"
import type { Chapter } from "@/types/chapter"

jest.mock("@/features/reader/readers/vertical/components/ChapterBlock", () => ({
    __esModule: true,
    default: ({ ref }: { ref: (node: HTMLElement | null) => void }) => <section ref={ref}>Page</section>
}))

jest.mock("@/features/reader/readers/horizontal/components/ChapterFooter", () => ({
    __esModule: true,
    default: () => <div>Footer</div>
}))

jest.mock("@/features/reader/components/ReaderPage", () => ({
    __esModule: true,
    default: () => <div>Horizontal page</div>
}))

function useShortcut() {
    const dispatch = useAppDispatch()
    const enabled = useAppSelector(selectAutoScrollEnabled)
    useToggleAutoScrollOnSpace(true, () => {
        if (enabled) {
            dispatch(stopAutoScroll())
            dispatch(setNavOpen(true))
        } else {
            dispatch(setNavOpen(false))
            dispatch(startAutoScroll())
        }
    })
}

const chapter = { id: 1, chapter: 1, pages: [{ width: 100, height: 200 }] } as Chapter
const chapters = [chapter]
const noop = () => {}

function AutoScrollScreen() {
    useShortcut()

    return (
        <VerticalScreen
            chapters={chapters}
            infinityChapter={false}
            onProgressChanged={noop}
            onLoadNextChapter={noop}
            onChapterEnd={noop}
        />
    )
}

test("a delayed scroll event leaves navigation open until the next tap", () => {
    jest.useFakeTimers()
    const scrollY = jest.replaceProperty(window, "scrollY", 0)
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(noop)
    const scrollBy = jest.spyOn(window, "scrollBy").mockImplementation(noop)
    const scrollHeight = jest.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(2000)
    const store = makeStore()
    store.dispatch(initReader({ chapter: { data: chapter }, pageNumber: 0, procent: 0 }))
    const { unmount } = render(<Provider store={store}><AutoScrollScreen /></Provider>)

    try {
        const page = screen.getByText("Page")
        jest.spyOn(page, "getBoundingClientRect").mockReturnValue({ top: 0, bottom: 2000 } as DOMRect)
        act(() => jest.advanceTimersToNextFrame())
        fireEvent.keyDown(document.body, { key: " " })
        act(() => jest.advanceTimersByTime(48))
        expect(scrollBy).toHaveBeenCalled()

        fireEvent.click(page)
        expect(selectNavOpen(store.getState())).toBe(true)
        scrollBy.mockClear()
        fireEvent.scroll(window)
        act(() => jest.advanceTimersByTime(200))
        expect(selectNavOpen(store.getState())).toBe(true)
        expect(scrollBy).not.toHaveBeenCalled()

        fireEvent.click(page)
        expect(selectNavOpen(store.getState())).toBe(false)
        act(() => jest.advanceTimersByTime(48))
        expect(scrollBy).toHaveBeenCalled()

        act(() => { store.dispatch(stopAutoScroll()) })
        fireEvent.click(page)
        scrollY.replaceValue(100)
        fireEvent.scroll(window)
        expect(selectNavOpen(store.getState())).toBe(false)
    } finally {
        unmount()
        scrollY.restore()
        scrollTo.mockRestore()
        scrollBy.mockRestore()
        scrollHeight.mockRestore()
        jest.useRealTimers()
    }
})

test("the second Space keeps navigation open after the last automatic scroll event", () => {
    jest.useFakeTimers()
    const scrollY = jest.replaceProperty(window, "scrollY", 0)
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(noop)
    const scrollBy = jest.spyOn(window, "scrollBy").mockImplementation((options: ScrollToOptions | number, y?: number) => {
        const distance = typeof options === "number" ? y : options.top
        scrollY.replaceValue(window.scrollY + (distance ?? 0))
    })
    const scrollHeight = jest.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(2000)
    const store = makeStore()
    store.dispatch(initReader({ chapter: { data: chapter }, pageNumber: 0, procent: 0 }))
    const { unmount } = render(<Provider store={store}><AutoScrollScreen /></Provider>)

    try {
        jest.spyOn(screen.getByText("Page"), "getBoundingClientRect").mockReturnValue({ top: 0, bottom: 2000 } as DOMRect)
        act(() => jest.advanceTimersToNextFrame())
        fireEvent.keyDown(document.body, { key: " " })
        act(() => jest.advanceTimersByTime(48))
        expect(window.scrollY).toBeGreaterThan(0)

        fireEvent.keyDown(document.body, { key: " " })
        expect(selectAutoScrollEnabled(store.getState())).toBe(false)
        expect(selectNavOpen(store.getState())).toBe(true)

        const stoppedAt = window.scrollY
        fireEvent.scroll(window)
        act(() => jest.advanceTimersByTime(200))
        expect(window.scrollY).toBe(stoppedAt)
        expect(selectNavOpen(store.getState())).toBe(true)

        scrollY.replaceValue(stoppedAt + 100)
        fireEvent.scroll(window)
        expect(selectNavOpen(store.getState())).toBe(false)
    } finally {
        unmount()
        scrollY.restore()
        scrollTo.mockRestore()
        scrollBy.mockRestore()
        scrollHeight.mockRestore()
        jest.useRealTimers()
    }
})

function SpaceShortcut() {
    useShortcut()
    return <input aria-label="Comment" />
}

test("Space toggles auto-scroll, opens navigation when stopping and respects input focus", () => {
    const store = makeStore()
    render(<Provider store={store}><SpaceShortcut /></Provider>)

    expect(fireEvent.keyDown(screen.getByRole("textbox"), { key: " " })).toBe(true)
    expect(selectAutoScrollEnabled(store.getState())).toBe(false)

    expect(fireEvent.keyDown(document.body, { key: " " })).toBe(false)
    expect(selectNavOpen(store.getState())).toBe(false)
    expect(selectAutoScrollRunning(store.getState())).toBe(true)

    expect(fireEvent.keyDown(document.body, { key: " ", repeat: true })).toBe(false)
    expect(selectAutoScrollRunning(store.getState())).toBe(true)

    expect(fireEvent.keyDown(document.body, { key: " " })).toBe(false)
    expect(selectNavOpen(store.getState())).toBe(true)
    expect(selectAutoScrollEnabled(store.getState())).toBe(false)

    fireEvent.keyDown(document.body, { key: " " })
    act(() => { store.dispatch(setNavOpen(true)) })
    expect(selectAutoScrollRunning(store.getState())).toBe(false)

    expect(fireEvent.keyDown(document.body, { key: " " })).toBe(false)
    expect(selectNavOpen(store.getState())).toBe(true)
    expect(selectAutoScrollEnabled(store.getState())).toBe(false)
})

test.each(["wheel", "touch"])("AUTOPLAY-001 pauses vertical scrolling during %s input", input => {
    jest.useFakeTimers()
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(noop)
    const scrollBy = jest.spyOn(window, "scrollBy").mockImplementation(noop)
    const height = jest.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(2000)
    const store = makeStore()
    store.dispatch(initReader({ chapter: { data: chapter }, pageNumber: 0, procent: 0 }))
    const { unmount } = render(<Provider store={store}><AutoScrollScreen /></Provider>)

    try {
        act(() => jest.advanceTimersToNextFrame())
        fireEvent.keyDown(document.body, { key: " " })
        const page = screen.getByText("Page")
        if (input === "wheel") {
            fireEvent.wheel(page, { deltaY: 100 })
        } else {
            fireEvent.touchStart(page)
            fireEvent.scroll(window)
            act(() => jest.advanceTimersByTime(300))
            expect(scrollBy).not.toHaveBeenCalled()
            fireEvent.touchEnd(page)
        }
        act(() => jest.advanceTimersByTime(150))
        expect(scrollBy).not.toHaveBeenCalled()
        act(() => jest.advanceTimersByTime(30))
        act(() => jest.advanceTimersByTime(48))
        expect(scrollBy).toHaveBeenCalled()
    } finally {
        unmount()
        scrollTo.mockRestore()
        scrollBy.mockRestore()
        height.mockRestore()
        jest.useRealTimers()
    }
})

function HorizontalAutoplayScreen({ onLoadNextChapter, infinityChapter }: {
    onLoadNextChapter: (chapter: Chapter) => void | Promise<void>
    infinityChapter: boolean
}) {
    const chapters = useAppSelector(selectChapters)
    const dispatch = useAppDispatch()
    useShortcut()
    return <HorizontalScreen
        chapters={chapters}
        infinityChapter={infinityChapter}
        onPageChanged={(chapterIndex, page) => {
            dispatch(setCurrentChapterIndex(chapterIndex))
            dispatch(setCurrentPageNumber(page))
        }}
        onLoadNextChapter={onLoadNextChapter}
        onChapterFinished={noop}
    />
}

test("AUTOPLAY-002 waits for the next chapter and AUTOPLAY-004 stops at the last footer", () => {
    jest.useFakeTimers()
    const store = makeStore()
    const first = { ...chapter, next_chapter_id: 2 }
    store.dispatch(initReader({ chapter: { data: first }, pageNumber: 0, procent: 0 }))
    const load = jest.fn()
    const { unmount } = render(
        <Provider store={store}><HorizontalAutoplayScreen infinityChapter onLoadNextChapter={load} /></Provider>
    )

    try {
        fireEvent.keyDown(document.body, { key: " " })
        act(() => jest.advanceTimersByTime(AUTO_SCROLL_PAGE_INTERVAL_MS))
        expect(load).toHaveBeenCalledWith(first)
        expect(selectAutoScrollRunning(store.getState())).toBe(true)
        act(() => jest.advanceTimersByTime(AUTO_SCROLL_PAGE_INTERVAL_MS))
        expect(store.getState().reader.reader.currChapterInd).toBe(0)

        act(() => { store.dispatch(addChapter({ data: { ...chapter, id: 2, chapter: 2 } })) })
        act(() => jest.advanceTimersByTime(AUTO_SCROLL_PAGE_INTERVAL_MS))
        expect(store.getState().reader.reader.currChapterInd).toBe(1)
        expect(store.getState().reader.reader.currPageNumber).toBe(0)
        expect(store.getState().reader.reader.currProcent).toBe(0)
        act(() => jest.advanceTimersByTime(AUTO_SCROLL_PAGE_INTERVAL_MS))
        expect(selectAutoScrollEnabled(store.getState())).toBe(false)
        expect(selectNavOpen(store.getState())).toBe(true)
    } finally {
        unmount()
        jest.useRealTimers()
    }
})

test.each(["none", "click", "key"])("AUTOPLAY-003 counts inactivity from the latest input (%s)", input => {
    jest.useFakeTimers()
    const store = makeStore()
    store.dispatch(initReader({
        chapter: { data: { ...chapter, next_chapter_id: 2 } }, pageNumber: 0, procent: 0
    }))
    const { unmount } = render(
        <Provider store={store}><HorizontalAutoplayScreen infinityChapter onLoadNextChapter={noop} /></Provider>
    )

    try {
        fireEvent.keyDown(document.body, { key: " " })
        act(() => jest.advanceTimersByTime(10 * 60 * 1000 - 1))
        expect(screen.queryByRole("dialog")).toBeNull()
        if (input === "click") fireEvent.click(document.body)
        if (input === "key") fireEvent.keyDown(document.body, { key: "ArrowUp" })
        if (input !== "none") {
            act(() => jest.advanceTimersByTime(10 * 60 * 1000 - 1))
            expect(screen.queryByRole("dialog")).toBeNull()
        }
        act(() => jest.advanceTimersByTime(1))
        expect(screen.getByRole("dialog", { name: "Автопрокрутка" }).textContent).toContain("Автопрокрутка остановлена. Продолжить?")
        fireEvent.click(screen.getByRole("button", { name: "Да" }))
        expect(selectAutoScrollEnabled(store.getState())).toBe(true)
        act(() => jest.advanceTimersByTime(300))
        expect(screen.queryByRole("dialog")).toBeNull()
    } finally {
        unmount()
        jest.useRealTimers()
    }
})

test("AUTOPLAY-001 restarts the horizontal timer when a gesture ends", () => {
    jest.useFakeTimers()
    const store = makeStore()
    const twoPages = { ...chapter, pages: [...chapter.pages!, ...chapter.pages!] }
    store.dispatch(initReader({ chapter: { data: twoPages }, pageNumber: 0, procent: 0 }))
    const { unmount } = render(
        <Provider store={store}><HorizontalAutoplayScreen infinityChapter={false} onLoadNextChapter={noop} /></Provider>
    )

    try {
        const surface = document.getElementById("offset-container")!
        jest.spyOn(surface, "clientWidth", "get").mockReturnValue(300)
        const emitPointer = (type: string) => {
            const event = new MouseEvent(type, { bubbles: true, clientX: 150, button: 0 })
            Object.defineProperty(event, "pointerId", { value: 1 })
            fireEvent(surface, event)
        }

        fireEvent.keyDown(document.body, { key: " " })
        act(() => jest.advanceTimersByTime(AUTO_SCROLL_PAGE_INTERVAL_MS - 1))
        emitPointer("pointerdown")
        act(() => jest.advanceTimersByTime(AUTO_SCROLL_PAGE_INTERVAL_MS))
        expect(store.getState().reader.reader.currPageNumber).toBe(0)
        emitPointer("pointercancel")
        act(() => jest.advanceTimersByTime(AUTO_SCROLL_PAGE_INTERVAL_MS - 1))
        expect(store.getState().reader.reader.currPageNumber).toBe(0)
        act(() => jest.advanceTimersByTime(1))
        expect(store.getState().reader.reader.currPageNumber).toBe(1)
    } finally {
        unmount()
        jest.useRealTimers()
    }
})

test.each(["vertical", "horizontal"])("%s wake lock follows navigation, settings, manual pauses, idle dialog and stop", async mode => {
    jest.useFakeTimers()
    const original = Object.getOwnPropertyDescriptor(navigator, "wakeLock")
    const locks: jest.Mock[] = []
    const request = jest.fn(async () => {
        const sentinel = new EventTarget()
        const release = jest.fn(async () => {})
        locks.push(release)
        return Object.assign(sentinel, { release, released: false })
    })
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } })
    const visibility = jest.spyOn(document, "visibilityState", "get").mockReturnValue("visible")
    const scrollTo = jest.spyOn(window, "scrollTo").mockImplementation(noop)
    const scrollBy = jest.spyOn(window, "scrollBy").mockImplementation(noop)
    const height = jest.spyOn(document.documentElement, "scrollHeight", "get").mockReturnValue(2000)
    const store = makeStore()
    store.dispatch(initReader({ chapter: { data: { ...chapter, next_chapter_id: 2 } }, pageNumber: 0, procent: 0 }))
    const { unmount } = render(<Provider store={store}>
        {mode === "vertical" ? <AutoScrollScreen /> : <HorizontalAutoplayScreen infinityChapter onLoadNextChapter={noop} />}
    </Provider>)
    try {
        await act(async () => { fireEvent.keyDown(document.body, { key: " " }) })
        expect(request).toHaveBeenCalledTimes(1)
        await act(async () => { store.dispatch(setNavOpen(true)) })
        expect(locks[0]).toHaveBeenCalledTimes(1)
        await act(async () => { store.dispatch(setNavOpen(false)) })
        expect(request).toHaveBeenCalledTimes(2)
        await act(async () => { store.dispatch(setReadingSettingsOpen(true)) })
        expect(locks[1]).toHaveBeenCalledTimes(1)
        await act(async () => { store.dispatch(setReadingSettingsOpen(false)) })
        expect(request).toHaveBeenCalledTimes(3)

        if (mode === "vertical") {
            await act(async () => { fireEvent.wheel(screen.getByText("Page"), { deltaY: 100 }) })
            expect(locks[2]).toHaveBeenCalledTimes(1)
            await act(async () => { jest.advanceTimersByTime(180) })
        } else {
            const surface = document.getElementById("offset-container")!
            jest.spyOn(surface, "clientWidth", "get").mockReturnValue(300)
            const emit = (type: string) => {
                const event = new MouseEvent(type, { bubbles: true, clientX: 150, button: 0 })
                Object.defineProperty(event, "pointerId", { value: 1 })
                fireEvent(surface, event)
            }
            await act(async () => { emit("pointerdown") })
            expect(locks[2]).toHaveBeenCalledTimes(1)
            await act(async () => { emit("pointercancel") })
        }
        expect(request).toHaveBeenCalledTimes(4)
        await act(async () => { jest.advanceTimersByTime(10 * 60 * 1000) })
        expect(screen.getByRole("dialog", { name: "Автопрокрутка" })).toBeTruthy()
        expect(locks[3]).toHaveBeenCalledTimes(1)
        await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Да" })) })
        expect(request).toHaveBeenCalledTimes(5)
        await act(async () => { store.dispatch(stopAutoScroll()) })
        expect(locks[4]).toHaveBeenCalledTimes(1)
    } finally {
        unmount()
        if (original) Object.defineProperty(navigator, "wakeLock", original)
        else Reflect.deleteProperty(navigator, "wakeLock")
        visibility.mockRestore()
        scrollTo.mockRestore()
        scrollBy.mockRestore()
        height.mockRestore()
        jest.restoreAllMocks()
        jest.useRealTimers()
    }
})

function SnackbarHarness() {
    const { show } = useReaderSnackbarController()
    return (
        <>
            <button onClick={() => show("Autoplay enabled")}>Start</button>
            <ReaderSnackbar />
        </>
    )
}

test("the reader snackbar sits above the controls and closes after three seconds", () => {
    jest.useFakeTimers()
    const store = makeStore()
    const { unmount } = render(<Provider store={store}><SnackbarHarness /></Provider>)

    try {
        fireEvent.click(screen.getByRole("button", { name: "Start" }))
        const snackbar = screen.getByText("Autoplay enabled").closest<HTMLElement>(".MuiSnackbar-root")
        expect(snackbar?.style.bottom).toBe("100px")
        act(() => jest.advanceTimersByTime(2999))
        expect(store.getState().reader.ui.snackbar.open).toBe(true)
        act(() => jest.advanceTimersByTime(1))
        expect(store.getState().reader.ui.snackbar.open).toBe(false)
        act(() => jest.advanceTimersByTime(300))
        expect(screen.queryByText("Autoplay enabled")).toBeNull()
    } finally {
        unmount()
        jest.useRealTimers()
    }
})
