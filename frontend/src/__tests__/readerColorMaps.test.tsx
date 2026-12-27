import { act, fireEvent, render as renderUI, renderHook, screen } from "@testing-library/react"
import { Provider } from "react-redux"
import base64ToFile from "@/lib/base64ToFile"
import ReaderPage from "@/features/reader/components/ReaderPage"
import useColorMapUrl from "@/features/reader/hooks/useColorMapUrl"
import usePageLoader from "@/features/reader/hooks/usePageLoader"
import { makeStore } from "@/lib/state/store"
import { initReader } from "@/features/reader/states/reader/slice"
import { selectChapterBackgroundColor } from "@/features/reader/states/reader/selectors"
import ChapterBlock from "@/features/reader/readers/vertical/components/ChapterBlock"
import HorizontalScreen from "@/features/reader/readers/horizontal/components/Screen"
import type Page from "@/types/chapter/page"
import type { Chapter, ChapterContext } from "@/types/chapter"
import { ReadingModeEnum } from "@/features/translations/entities/reading-mode.enum"

jest.mock("@/features/reader/hooks/usePageLoader")
jest.mock("next/image", () => ({
    __esModule: true,
    default: (props: React.ComponentProps<"img">) => <img {...props} />
}))
jest.mock("@/features/reader/components/ChapterFooterInner", () => ({
    __esModule: true,
    default: () => <div>Footer</div>
}))

const page: Page = {
    uuid: "page-1", link: "/page.webp", width: 100, height: 200,
    orig_filename: "page.webp", color_map: "AQID"
}

function render(ui: React.ReactElement) {
    return renderUI(ui, { wrapper: ({ children }) => <Provider store={makeStore()}>{children}</Provider> })
}

function getPageGlowStyle(pageElement: HTMLElement) {
    for (const sheet of document.styleSheets) {
        for (const rule of sheet.cssRules) {
            if (!(rule instanceof CSSStyleRule) || !rule.selectorText.endsWith("::before")) continue

            const selector = rule.selectorText.slice(0, -"::before".length)
            if (pageElement.matches(selector)) return rule.style
        }
    }

    return undefined
}

function prepareReaderChapter(defaultReadingMode: ReadingModeEnum) {
    const store = makeStore()
    const chapter = { id: 1, pages: [page], main_color: "#112233", background_color_map: null } as Chapter
    const context = { translation: { default_reading_mode: { id: defaultReadingMode } } } as ChapterContext

    store.dispatch(initReader({ chapter: { data: chapter, context }, pageNumber: 0, procent: 0 }))

    return { store, chapter }
}

beforeEach(() => {
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: 500 } as DOMRect)
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: jest.fn(() => "blob:map") })
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: jest.fn() })
    jest.mocked(usePageLoader).mockReturnValue(undefined)
})

afterEach(() => jest.restoreAllMocks())

test("base64 is decoded into a File with its bytes, name and MIME type", async () => {
    const file = base64ToFile("AQID/w==", "mask.webp", "image/webp")
    expect(file).toBeInstanceOf(File)
    expect(file.name).toBe("mask.webp")
    expect(file.type).toBe("image/webp")
    const bytes = await new Promise<ArrayBuffer>((resolve, reject) => {
        const reader = new FileReader()
        reader.onload = () => resolve(reader.result as ArrayBuffer)
        reader.onerror = reject
        reader.readAsArrayBuffer(file)
    })
    expect([...new Uint8Array(bytes)]).toEqual([1, 2, 3, 255])
    expect(() => base64ToFile("!invalid!", "mask.webp", "image/webp")).toThrow()
})

test("map URLs are released when the map changes or is removed", () => {
    const { result, rerender, unmount } = renderHook(({ map }) => useColorMapUrl(map), {
        initialProps: { map: "AQID" as string | null }
    })
    expect(result.current).toBe("blob:map")
    rerender({ map: "BAUG" })
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(1)
    rerender({ map: null })
    expect(result.current).toBeNull()
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(2)
    rerender({ map: "!invalid!" })
    expect(result.current).toBeNull()
    unmount()
})

test("an omitted map does not create a URL or prevent rendering", () => {
    const { result } = renderHook(() => useColorMapUrl())
    expect(result.current).toBeNull()
    expect(URL.createObjectURL).not.toHaveBeenCalled()
    render(<ReaderPage page={{ ...page, color_map: undefined }} />)
    expect(screen.queryByAltText("Страница")).toBeNull()
})

test("the page map appears until the image is loaded, including when the page changes", () => {
    let callback: () => void = () => {}
    let loadedUrl: string | undefined
    const loader = {
        getPageImageUrlByUUID: jest.fn(() => loadedUrl),
        addLoadingCallback: jest.fn((_page, onLoaded) => { callback = onLoaded }),
        removeLoadingCallback: jest.fn()
    }
    jest.mocked(usePageLoader).mockReturnValue(loader as unknown as ReturnType<typeof usePageLoader>)
    const { rerender, unmount } = render(<ReaderPage page={page} />)
    expect(getComputedStyle(screen.getByRole("img", { name: "Страница загружается" })).filter).not.toContain("blur")
    expect(screen.queryByAltText("Страница")).toBeNull()
    loadedUrl = "blob:original"
    act(() => callback())
    expect(screen.getByAltText("Страница").getAttribute("src")).toBe("blob:original")
    expect((screen.getByAltText("Страница") as HTMLImageElement).style.opacity).toBe("0")
    expect(screen.getByRole("img", { name: "Страница загружается" })).toBeTruthy()
    fireEvent.load(screen.getByAltText("Страница"))
    expect((screen.getByAltText("Страница") as HTMLImageElement).style.opacity).toBe("1")
    expect(screen.queryByRole("img", { name: "Страница загружается" })).toBeNull()
    loadedUrl = undefined
    rerender(<ReaderPage page={{ ...page, uuid: "page-2" }} />)
    expect(screen.getByRole("img", { name: "Страница загружается" })).toBeTruthy()
    expect(screen.queryByAltText("Страница")).toBeNull()
    unmount()
    expect(loader.removeLoadingCallback).toHaveBeenCalledTimes(2)
    expect(URL.revokeObjectURL).toHaveBeenCalledTimes(jest.mocked(URL.createObjectURL).mock.calls.length)
})

test("a page without a map keeps its aspect ratio while loading", () => {
    const { container } = render(<ReaderPage page={{ ...page, color_map: null }} />)
    expect(screen.queryByAltText("Страница")).toBeNull()
    expect(getComputedStyle(container.firstElementChild!).aspectRatio.replace(/\s/g, "")).toBe("100/200")
})

test("a page without a map does not reuse glow styles from a previous page", () => {
    const { container, rerender } = render(<ReaderPage page={page} />)
    expect(getPageGlowStyle(container.firstElementChild as HTMLElement)).toBeDefined()

    rerender(<ReaderPage page={{ ...page, uuid: "page-without-map", color_map: null }} />)
    expect(getPageGlowStyle(container.firstElementChild as HTMLElement)).toBeUndefined()
})

test.each([
    ["#112233", "#445566", "#112233"],
    [null, "#445566", "#445566"],
    [null, null, "#FFFFFF"],
])("chapter color %s overrides translation color %s", (chapterColor, translationColor, expected) => {
    const store = makeStore()
    const chapter = { id: 1, pages: [page], main_color: chapterColor } as Chapter
    const context = { translation: { main_color: translationColor } } as ChapterContext
    store.dispatch(initReader({ chapter: { data: chapter, context }, pageNumber: 0, procent: 0 }))
    expect(selectChapterBackgroundColor(store.getState(), 1)).toBe(expected)
})

test("vertical chapters place the chapter map behind the enlarged page map", () => {
    const store = makeStore()
    const chapter = { id: 1, pages: [page], main_color: "#112233", background_color_map: "BAUG" } as Chapter
    store.dispatch(initReader({ chapter: { data: chapter }, pageNumber: 0, procent: 0 }))
    const { container } = render(<Provider store={store}><ChapterBlock chapter={chapter} /></Provider>)
    expect(getComputedStyle(container.firstElementChild!).backgroundColor).toBe("rgb(17, 34, 51)")
    expect(getComputedStyle(container.firstElementChild!.firstElementChild!).backgroundImage).toContain("blob:map")
    const placeholder = screen.getByRole("img", { name: "Страница загружается" })
    const pageElement = placeholder.parentElement!.parentElement!
    const glowStyle = getPageGlowStyle(pageElement)
    expect(getComputedStyle(placeholder).filter).not.toContain("blur")
    expect(glowStyle?.filter).toBe("blur(20px)")
    expect(glowStyle?.transform).toBe("scaleX(1.3)")
})

test.each([
    [1000, 2000, "min(100%, 50dvh)"],
    [2000, 1000, "min(100%, 200dvh)"],
    [1000, 1000, "min(100%, 100dvh)"],
])("horizontal pages %sx%s fit the viewport before and after loading", (width, height, expectedWidth) => {
    let callback = () => {}
    let loadedUrl: string | undefined
    const loader = {
        getPageImageUrlByUUID: jest.fn(() => loadedUrl),
        addLoadingCallback: jest.fn((_page, onLoaded) => { callback = onLoaded }),
        removeLoadingCallback: jest.fn()
    }
    jest.mocked(usePageLoader).mockReturnValue(loader as unknown as ReturnType<typeof usePageLoader>)
    const store = makeStore()
    const chapter = { id: 1, pages: [{ ...page, width, height }], main_color: null } as Chapter
    const context = { translation: { main_color: null } } as ChapterContext
    store.dispatch(initReader({ chapter: { data: chapter, context }, pageNumber: 0, procent: 0 }))
    render(<Provider store={store}>
        <HorizontalScreen
            chapters={[chapter]}
            infinityChapter={false}
            onPageChanged={() => {}}
            onLoadNextChapter={() => {}}
            onChapterFinished={() => {}}
        />
    </Provider>)

    const placeholder = screen.getByRole("img", { name: "Страница загружается" })
    const surface = placeholder.parentElement!.parentElement!
    expect(getComputedStyle(placeholder).filter).not.toContain("blur")
    expect(surface.style.width).toBe(expectedWidth)
    expect(surface.style.height).toBe("auto")
    expect(surface.style.maxWidth).toBe("100%")
    expect(surface.style.maxHeight).toBe("100%")
    expect(getComputedStyle(surface.parentElement!).backgroundColor).toBe("rgb(255, 255, 255)")
    expect(getPageGlowStyle(surface)?.transform).toBe("scaleX(1.3)")
    expect(getPageGlowStyle(surface)?.filter).toBe("blur(20px)")

    loadedUrl = "blob:original"
    act(() => callback())
    const image = screen.getByAltText("Страница") as HTMLImageElement
    expect(image.getAttribute("src")).toBe("blob:original")
    expect(screen.getByRole("img", { name: "Страница загружается" })).toBeTruthy()
    fireEvent.load(image)
    expect(screen.queryByRole("img", { name: "Страница загружается" })).toBeNull()
    expect(image.style.opacity).toBe("1")
    expect(image.style.filter).toBe("")
    expect(surface.style.width).toBe(expectedWidth)
    expect(surface.style.aspectRatio.replace(/\s/g, "")).toBe(`${width}/${height}`)
    expect(getPageGlowStyle(surface)?.filter).toBe("blur(20px)")
})

test("a disabled page shows its map without blur or external glow", () => {
    const { container } = render(<ReaderPage page={page} disableRender />)
    expect(getComputedStyle(screen.getByRole("img", { name: "Страница загружается" })).filter).not.toContain("blur")
    expect(getPageGlowStyle(container.firstElementChild as HTMLElement)).toBeUndefined()
    expect(screen.queryByAltText("Страница")).toBeNull()
})

test.each([
    [ReadingModeEnum.HORIZONTAL, false],
    [ReadingModeEnum.VERTICAL, true],
])("horizontal reader with default mode %s keeps placeholders and applies glow=%s", (mode, glowExpected) => {
    const { store, chapter } = prepareReaderChapter(mode)

    jest.mocked(usePageLoader).mockReturnValue({
        getPageImageUrlByUUID: () => "blob:original",
        removeLoadingCallback: jest.fn(),
    } as unknown as ReturnType<typeof usePageLoader>)

    const measure = jest.mocked(HTMLElement.prototype.getBoundingClientRect)
    measure.mockClear()

    const horizontalScreen = (
        <Provider store={store}>
            <HorizontalScreen
                chapters={[chapter]}
                infinityChapter={false}
                onPageChanged={() => {}}
                onLoadNextChapter={() => {}}
                onChapterFinished={() => {}}
            />
        </Provider>
    )
    const { rerender } = renderUI(horizontalScreen)

    const placeholder = screen.getByRole("img", { name: "Страница загружается" })
    const surface = placeholder.parentElement!.parentElement!

    expect(getComputedStyle(placeholder).backgroundImage).toContain("blob:map")
    expect(Boolean(getPageGlowStyle(surface))).toBe(glowExpected)
    if (!glowExpected) expect(measure).not.toHaveBeenCalled()

    fireEvent.load(screen.getByAltText("Страница"))

    expect(screen.queryByRole("img", { name: "Страница загружается" })).toBeNull()
    expect(Boolean(getPageGlowStyle(surface))).toBe(glowExpected)
    if (!glowExpected) expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:map")

    rerender(<Provider store={store}><ChapterBlock chapter={chapter} /></Provider>)

    const verticalSurface = screen.getByAltText("Страница").parentElement!.parentElement!
    expect(getPageGlowStyle(verticalSurface)?.filter).toBe("blur(20px)")

    rerender(horizontalScreen)

    const horizontalSurface = screen.getByAltText("Страница").parentElement!.parentElement!
    expect(Boolean(getPageGlowStyle(horizontalSurface))).toBe(glowExpected)
})

test.each([ReadingModeEnum.HORIZONTAL, ReadingModeEnum.VERTICAL])(
    "vertical reader preserves glow for translation default mode %s",
    mode => {
        const { store, chapter } = prepareReaderChapter(mode)

        renderUI(<Provider store={store}><ChapterBlock chapter={chapter} /></Provider>)

        const placeholder = screen.getByRole("img", { name: "Страница загружается" })

        expect(getPageGlowStyle(placeholder.parentElement!.parentElement!)?.filter).toBe("blur(20px)")
    }
)
