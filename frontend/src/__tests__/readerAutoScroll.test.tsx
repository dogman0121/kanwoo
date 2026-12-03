import { act, fireEvent, render, screen } from "@testing-library/react"
import { Provider, useSelector } from "react-redux"
import { makeStore } from "@/lib/state/store"
import VerticalScreen from "@/features/reader/readers/vertical/components/Screen"
import useToggleAutoScrollOnSpace from "@/features/reader/hooks/useToggleAutoScrollOnSpace"
import { initReader } from "@/features/reader/states/reader/slice"
import { selectAutoScrollEnabled, selectAutoScrollRunning, selectNavOpen, setNavOpen, startAutoScroll, stopAutoScroll } from "@/features/reader/states/ui/slice"
import type { Chapter } from "@/types/chapter"

jest.mock("@/features/reader/readers/vertical/components/ChapterBlock", () => ({
    __esModule: true,
    default: ({ ref }: { ref: (node: HTMLElement | null) => void }) => <section ref={ref}>Page</section>
}))

const chapter = { id: 1, pages: [{ width: 100, height: 200 }] } as Chapter
const chapters = [chapter]
const noop = () => {}

function AutoScrollScreen() {
    const autoScrollEnabled = useSelector(selectAutoScrollEnabled)
    const autoScrollRunning = useSelector(selectAutoScrollRunning)
    useToggleAutoScrollOnSpace(true)

    return (
        <VerticalScreen
            chapters={chapters}
            autoScrollEnabled={autoScrollEnabled}
            autoScrollRunning={autoScrollRunning}
            autoScrollSpeed={1}
            infinityChapter={false}
            onAutoScrollEnd={noop}
            onProgressChanged={noop}
            onLoadNextChapter={noop}
            onChapterEnd={noop}
        />
    )
}

test("a delayed scroll event leaves navigation open until the next tap", () => {
    jest.useFakeTimers()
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
        act(() => { store.dispatch(startAutoScroll()) })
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
        fireEvent.scroll(window)
        expect(selectNavOpen(store.getState())).toBe(false)
    } finally {
        unmount()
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
    useToggleAutoScrollOnSpace(true)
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
