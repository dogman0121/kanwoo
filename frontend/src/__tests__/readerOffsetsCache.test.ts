import { act, renderHook } from "@testing-library/react"
import type { Chapter } from "@/types/chapter"
import type Page from "@/types/chapter/page"
import useScrollController from "@/features/reader/readers/vertical/hooks/controllers/useScrollController"

type Geometry = { top: number, width: number, height: number }
const observers: { callback: ResizeObserverCallback, elements: Element[] }[] = []
let originalObserver: typeof ResizeObserver

beforeEach(() => {
    jest.useFakeTimers()
    originalObserver = globalThis.ResizeObserver
    observers.length = 0
    globalThis.ResizeObserver = class {
        elements: Element[] = []
        constructor(callback: ResizeObserverCallback) { observers.push({ callback, elements: this.elements }) }
        observe(element: Element) { this.elements.push(element) }
        disconnect() {}
    } as unknown as typeof ResizeObserver
    jest.spyOn(window, "scrollTo").mockImplementation(() => {})
    jest.replaceProperty(window, "scrollY", 0)
    jest.replaceProperty(window, "innerWidth", 800)
})

afterEach(() => {
    globalThis.ResizeObserver = originalObserver
    jest.restoreAllMocks()
    jest.useRealTimers()
})

function chapterFixture(id: number, top: number) {
    const readHeight = jest.fn(() => 200)
    const pages = Array.from({ length: 2 }, () => ({
        width: 100,
        get height() { return readHeight() }
    } as Page))
    const chapter = { id, pages } as Chapter
    const geometry: Geometry = { top, width: 500, height: 2100 }
    const element = document.createElement("section")
    Object.defineProperty(element, "clientWidth", { get: () => geometry.width })
    const measure = jest.spyOn(element, "getBoundingClientRect").mockImplementation(() => ({
        top: geometry.top - window.scrollY, width: geometry.width, height: geometry.height
    } as DOMRect))
    return { chapter, geometry, element, measure, readHeight }
}

function setup() {
    const fixtures = [chapterFixture(1, 100), chapterFixture(2, 2200), chapterFixture(3, 4300)]
    const onProgressChanged = jest.fn()
    const chapters = fixtures.map(fixture => fixture.chapter)
    const hook = renderHook(({ loadedChapters, initialized }) => useScrollController({
        chapters: loadedChapters, readerInitialized: initialized, readingProcent: 0, onProgressChanged
    }), { initialProps: { loadedChapters: chapters, initialized: false } })
    for (const fixture of fixtures) hook.result.current.chaptersRef.current.set(fixture.chapter.id, fixture.element)
    hook.rerender({ loadedChapters: chapters, initialized: true })
    fixtures.forEach(fixture => {
        expect(fixture.readHeight).toHaveBeenCalledTimes(2)
        fixture.readHeight.mockClear()
        fixture.measure.mockClear()
    })
    const resize = (...changed: typeof fixtures) => {
        const observer = observers[observers.length - 1]
        act(() => observer.callback(changed.map(fixture => ({
            target: fixture.element,
            contentRect: new DOMRect(0, 0, fixture.geometry.width, fixture.geometry.height),
            borderBoxSize: [], contentBoxSize: [], devicePixelContentBoxSize: []
        })), {} as ResizeObserver))
    }
    const scroll = (y: number) => {
        jest.replaceProperty(window, "scrollY", y)
        act(() => {
            window.dispatchEvent(new Event("scroll"))
            jest.advanceTimersByTime(200)
        })
    }
    return { ...hook, fixtures, chapters, resize, scroll, onProgressChanged }
}

test("initial resize notifications reuse geometry without measuring or traversing pages again", () => {
    const { fixtures, resize } = setup()
    resize(...fixtures)
    fixtures.forEach(fixture => {
        expect(fixture.measure).not.toHaveBeenCalled()
        expect(fixture.readHeight).not.toHaveBeenCalled()
    })
})

test("appending a chapter calculates only the appended pages", () => {
    const { fixtures, chapters, result, rerender, resize } = setup()
    const appended = chapterFixture(4, 6400)
    result.current.chaptersRef.current.set(4, appended.element)
    rerender({ loadedChapters: [...chapters, appended.chapter], initialized: true })
    expect(appended.readHeight).toHaveBeenCalledTimes(2)
    expect(appended.measure).toHaveBeenCalledTimes(1)
    resize(...fixtures, appended)
    fixtures.forEach(fixture => {
        expect(fixture.measure).not.toHaveBeenCalled()
        expect(fixture.readHeight).not.toHaveBeenCalled()
    })
})

test("a resized footer shifts following chapters without measuring them or recalculating pages", () => {
    const { fixtures, resize, scroll, onProgressChanged } = setup()
    fixtures[0].geometry.height += 80
    fixtures[1].geometry.top += 80
    fixtures[2].geometry.top += 80
    resize(fixtures[0])
    expect(fixtures[0].measure).toHaveBeenCalledTimes(1)
    expect(fixtures[1].measure).not.toHaveBeenCalled()
    expect(fixtures[2].measure).not.toHaveBeenCalled()
    fixtures.forEach(fixture => expect(fixture.readHeight).not.toHaveBeenCalled())
    scroll(fixtures[1].geometry.top)
    expect(onProgressChanged).toHaveBeenLastCalledWith(1, 0, 0)
    scroll(fixtures[2].geometry.top + 1000)
    expect(onProgressChanged).toHaveBeenLastCalledWith(2, 1, 0.5)
})

test("one chapter changing width recalculates only its pages and moves following chapters", () => {
    const { fixtures, resize, scroll, onProgressChanged } = setup()
    fixtures[1].geometry.width = 400
    fixtures[1].geometry.height = 1700
    fixtures[2].geometry.top -= 400
    resize(fixtures[1])
    expect(fixtures[1].readHeight).toHaveBeenCalledTimes(2)
    expect(fixtures[0].readHeight).not.toHaveBeenCalled()
    expect(fixtures[2].readHeight).not.toHaveBeenCalled()
    expect(fixtures[0].measure).not.toHaveBeenCalled()
    expect(fixtures[2].measure).not.toHaveBeenCalled()
    scroll(fixtures[1].geometry.top + 800)
    expect(onProgressChanged).toHaveBeenLastCalledWith(1, 1, 0.5)
    scroll(fixtures[2].geometry.top)
    expect(onProgressChanged).toHaveBeenLastCalledWith(2, 0, 0)
})

test("multiple resize entries combine shifts and repeated unchanged entries do no extra work", () => {
    const { fixtures, resize, scroll, onProgressChanged } = setup()
    fixtures[0].geometry.height += 100
    fixtures[1].geometry.top += 100
    fixtures[1].geometry.height += 200
    fixtures[2].geometry.top += 300
    resize(fixtures[1], fixtures[0])
    scroll(fixtures[2].geometry.top)
    expect(onProgressChanged).toHaveBeenLastCalledWith(2, 0, 0)
    fixtures.forEach(fixture => fixture.measure.mockClear())
    resize(...fixtures)
    fixtures.forEach(fixture => {
        expect(fixture.measure).not.toHaveBeenCalled()
        expect(fixture.readHeight).not.toHaveBeenCalled()
    })
})

test("a viewport width change recalculates geometry for every affected chapter", () => {
    const { fixtures, scroll, onProgressChanged } = setup()
    fixtures.forEach((fixture, index) => {
        fixture.geometry.width = 400
        fixture.geometry.height = 1700
        fixture.geometry.top = 100 + index * 1700
    })
    jest.replaceProperty(window, "innerWidth", 400)
    act(() => window.dispatchEvent(new Event("resize")))
    fixtures.forEach(fixture => {
        expect(fixture.readHeight).toHaveBeenCalledTimes(2)
        expect(fixture.measure).toHaveBeenCalledTimes(1)
    })
    scroll(fixtures[2].geometry.top + 800)
    expect(onProgressChanged).toHaveBeenLastCalledWith(2, 1, 0.5)
})

test("new page data invalidates just that chapter's cached geometry", () => {
    const { fixtures, chapters, rerender, scroll, onProgressChanged } = setup()
    const changed = { ...chapters[1], pages: [{ width: 100, height: 100 } as Page] }
    fixtures[1].geometry.height = 600
    fixtures[2].geometry.top -= 1500
    rerender({ loadedChapters: [chapters[0], changed, chapters[2]], initialized: true })
    expect(fixtures[1].measure).toHaveBeenCalledTimes(1)
    expect(fixtures[0].measure).not.toHaveBeenCalled()
    expect(fixtures[2].measure).not.toHaveBeenCalled()
    fixtures.forEach(fixture => expect(fixture.readHeight).not.toHaveBeenCalled())
    scroll(fixtures[1].geometry.top + 250)
    expect(onProgressChanged).toHaveBeenLastCalledWith(1, 0, 0.5)
    scroll(fixtures[2].geometry.top)
    expect(onProgressChanged).toHaveBeenLastCalledWith(2, 0, 0)
})

test("removing and readding a chapter discards its old page cache", () => {
    const { fixtures, chapters, result, rerender } = setup()
    result.current.chaptersRef.current.delete(3)
    rerender({ loadedChapters: chapters.slice(0, 2), initialized: true })
    result.current.chaptersRef.current.set(3, fixtures[2].element)
    rerender({ loadedChapters: chapters, initialized: true })
    expect(fixtures[2].readHeight).toHaveBeenCalledTimes(2)
    expect(fixtures[0].readHeight).not.toHaveBeenCalled()
    expect(fixtures[1].readHeight).not.toHaveBeenCalled()
})

test("removing a chapter in the middle refreshes following positions and reuses their pages", () => {
    const { fixtures, chapters, result, rerender, scroll, onProgressChanged } = setup()
    result.current.chaptersRef.current.delete(2)
    fixtures[2].geometry.top -= fixtures[1].geometry.height
    rerender({ loadedChapters: [chapters[0], chapters[2]], initialized: true })
    expect(fixtures[0].measure).not.toHaveBeenCalled()
    expect(fixtures[2].measure).toHaveBeenCalledTimes(1)
    fixtures.forEach(fixture => expect(fixture.readHeight).not.toHaveBeenCalled())
    scroll(fixtures[2].geometry.top)
    expect(onProgressChanged).toHaveBeenLastCalledWith(1, 0, 0)
})
