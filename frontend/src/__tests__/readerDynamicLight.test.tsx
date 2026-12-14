import { act, fireEvent, render, renderHook, screen } from "@testing-library/react"
import { Provider } from "react-redux"
import { makeStore } from "@/lib/state/store"
import useDynamicLightController from "@/features/reader/hooks/controllers/useDynamicLightController"
import ReaderPage from "@/features/reader/components/ReaderPage"
import usePageLoader from "@/features/reader/hooks/usePageLoader"
import settingsReducer, { loadSettings, setDynamiLightEnabled } from "@/features/reader/states/reading-settings/slice"
import type Page from "@/types/chapter/page"

jest.mock("@/features/reader/hooks/usePageLoader")
jest.mock("next/image", () => ({
    __esModule: true,
    default: (props: React.ComponentProps<"img">) => <img {...props} />
}))

afterEach(() => {
    jest.restoreAllMocks()
    localStorage.clear()
})

test("dynamic light follows the setting, viewport width and observed image size", () => {
    const store = makeStore()
    let width = 500
    let onResize = () => {}
    const disconnect = jest.fn()
    const originalObserver = global.ResizeObserver
    global.ResizeObserver = jest.fn(callback => {
        onResize = () => callback([], {} as ResizeObserver)
        return { observe: jest.fn(), disconnect, unobserve: jest.fn() }
    }) as unknown as typeof ResizeObserver
    const element = document.createElement("div")
    jest.spyOn(element, "getBoundingClientRect").mockImplementation(() => ({ width }) as DOMRect)
    const ref = { current: element }
    const viewport = jest.spyOn(document.documentElement, "clientWidth", "get").mockReturnValue(1000)
    const { result, unmount } = renderHook(() => useDynamicLightController(ref), {
        wrapper: ({ children }) => <Provider store={store}>{children}</Provider>
    })

    try {
        expect(result.current.enabled).toBe(true)
        act(() => { width = 1000; onResize() })
        expect(result.current.enabled).toBe(false)
        expect(store.getState().reader.settings.settings.dynamiLightEnabled).toBe(true)
        act(() => { width = 700; onResize() })
        expect(result.current.enabled).toBe(true)
        act(() => store.dispatch(setDynamiLightEnabled(false)))
        expect(result.current.enabled).toBe(false)
        act(() => store.dispatch(setDynamiLightEnabled(true)))
        expect(result.current.enabled).toBe(true)
        act(() => { viewport.mockReturnValue(700); window.dispatchEvent(new Event("resize")) })
        expect(result.current.enabled).toBe(false)
    } finally {
        unmount()
        expect(disconnect).toHaveBeenCalled()
        global.ResizeObserver = originalObserver
    }
})

test("existing saved settings default dynamic light to enabled and persist the toggle", () => {
    localStorage.setItem("reading_settings", JSON.stringify({ autoSave: false }))
    const state = settingsReducer(undefined, loadSettings())
    expect(state.settings).toMatchObject({ autoSave: false, dynamiLightEnabled: true })
    const disabled = settingsReducer(state, setDynamiLightEnabled(false))
    expect(disabled.settings.dynamiLightEnabled).toBe(false)
    expect(settingsReducer(undefined, loadSettings()).settings.dynamiLightEnabled).toBe(false)
})

test("a full-width page keeps its placeholder until onLoad and releases its decoded map", () => {
    const store = makeStore()
    jest.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue({ width: window.innerWidth } as DOMRect)
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: jest.fn(() => "blob:placeholder") })
    Object.defineProperty(URL, "revokeObjectURL", { configurable: true, value: jest.fn() })
    const page = { uuid: "1", link: "/1.webp", width: 100, height: 200, color_map: "AQID" } as Page
    jest.mocked(usePageLoader).mockReturnValue({
        getPageImageUrlByUUID: () => "blob:main",
        removeLoadingCallback: jest.fn()
    } as unknown as ReturnType<typeof usePageLoader>)
    const { rerender } = render(<ReaderPage page={page} />, {
        wrapper: ({ children }) => <Provider store={store}>{children}</Provider>
    })
    expect(screen.getByRole("img", { name: "Страница загружается" })).toBeTruthy()
    expect(URL.createObjectURL).toHaveBeenCalledTimes(1)
    fireEvent.load(screen.getByAltText("Страница"))
    expect(screen.queryByRole("img", { name: "Страница загружается" })).toBeNull()
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:placeholder")
    // Reusing the image URL for a different page still requires its onLoad.
    rerender(<ReaderPage page={{ ...page, uuid: "2" }} />)
    expect(screen.getByRole("img", { name: "Страница загружается" })).toBeTruthy()
})
