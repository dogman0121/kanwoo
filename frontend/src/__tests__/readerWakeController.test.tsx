import { act, renderHook } from "@testing-library/react"
import { StrictMode } from "react"
import useWakeController from "@/features/reader/hooks/controllers/useWakeController"

const originalWakeLock = Object.getOwnPropertyDescriptor(navigator, "wakeLock")

function makeSentinel() {
    const sentinel = new EventTarget() as WakeLockSentinel
    Object.defineProperty(sentinel, "released", { value: false, configurable: true })
    const release = jest.fn(async () => {
        Object.defineProperty(sentinel, "released", { value: true, configurable: true })
        sentinel.dispatchEvent(new Event("release"))
    })
    Object.defineProperty(sentinel, "release", { value: release })
    return { sentinel, release }
}

function installWakeLock(request = jest.fn(async () => makeSentinel().sentinel)) {
    Object.defineProperty(navigator, "wakeLock", { configurable: true, value: { request } })
    return request
}

beforeEach(() => {
    jest.spyOn(document, "visibilityState", "get").mockReturnValue("visible")
})

afterEach(() => {
    jest.restoreAllMocks()
    if (originalWakeLock) Object.defineProperty(navigator, "wakeLock", originalWakeLock)
    else Reflect.deleteProperty(navigator, "wakeLock")
})

test("requests once, releases on pause and acquires a new lock on resume", async () => {
    const first = makeSentinel()
    const second = makeSentinel()
    const request = installWakeLock(jest.fn().mockResolvedValueOnce(first.sentinel).mockResolvedValueOnce(second.sentinel))
    const { result, unmount } = renderHook(useWakeController)
    await act(async () => { result.current.request(); result.current.request() })
    expect(request).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledWith("screen")
    await act(async () => { result.current.request() })
    expect(request).toHaveBeenCalledTimes(1)
    await act(async () => { result.current.release() })
    expect(first.release).toHaveBeenCalledTimes(1)
    await act(async () => { result.current.request() })
    expect(request).toHaveBeenCalledTimes(2)
    unmount()
    expect(second.release).toHaveBeenCalledTimes(1)
})

test("visibility restores only a lock that is still wanted", async () => {
    const first = makeSentinel()
    const request = installWakeLock(jest.fn().mockResolvedValue(first.sentinel))
    const visibility = jest.spyOn(document, "visibilityState", "get")
    const { result } = renderHook(useWakeController)
    await act(async () => { result.current.request() })
    visibility.mockReturnValue("hidden")
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")) })
    expect(first.release).toHaveBeenCalledTimes(1)
    visibility.mockReturnValue("visible")
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")) })
    expect(request).toHaveBeenCalledTimes(2)
    act(() => { result.current.release() })
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")) })
    expect(request).toHaveBeenCalledTimes(2)
})

test.each(["pause", "unmount", "hide"])("releases a delayed response after %s", async action => {
    const lock = makeSentinel()
    let resolve!: (sentinel: WakeLockSentinel) => void
    const request = installWakeLock(jest.fn(() => new Promise<WakeLockSentinel>(done => { resolve = done })))
    const { result, unmount } = renderHook(useWakeController)
    act(() => { result.current.request() })
    if (action === "pause") act(() => { result.current.release() })
    if (action === "unmount") unmount()
    if (action === "hide") {
        jest.spyOn(document, "visibilityState", "get").mockReturnValue("hidden")
        act(() => { document.dispatchEvent(new Event("visibilitychange")) })
    }
    await act(async () => { resolve(lock.sentinel) })
    expect(lock.release).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledTimes(1)
})

test("pause and resume during a pending request discard the old response and acquire again", async () => {
    const old = makeSentinel()
    const next = makeSentinel()
    let resolve!: (sentinel: WakeLockSentinel) => void
    const request = installWakeLock(jest.fn()
        .mockImplementationOnce(() => new Promise<WakeLockSentinel>(done => { resolve = done }))
        .mockResolvedValue(next.sentinel))
    const { result, unmount } = renderHook(useWakeController, { wrapper: StrictMode })
    act(() => { result.current.request(); result.current.release(); result.current.request() })
    await act(async () => { resolve(old.sentinel) })
    expect(old.release).toHaveBeenCalledTimes(1)
    expect(request).toHaveBeenCalledTimes(2)
    unmount()
    expect(next.release).toHaveBeenCalledTimes(1)
})

test("does not retry continuously after a browser refusal or system release", async () => {
    const lock = makeSentinel()
    const request = installWakeLock(jest.fn().mockRejectedValueOnce(new Error("Power saving")).mockResolvedValue(lock.sentinel))
    const { result } = renderHook(useWakeController)
    await act(async () => { result.current.request() })
    expect(request).toHaveBeenCalledTimes(1)
    await act(async () => { result.current.request() })
    await act(async () => { await lock.release() })
    expect(request).toHaveBeenCalledTimes(2)
    await act(async () => { result.current.request() })
    expect(request).toHaveBeenCalledTimes(3)
})

test("works without the API and waits until the document becomes visible", async () => {
    Reflect.deleteProperty(navigator, "wakeLock")
    const { result } = renderHook(useWakeController)
    await act(async () => { result.current.request(); result.current.release() })
    const request = installWakeLock()
    const visibility = jest.spyOn(document, "visibilityState", "get").mockReturnValue("hidden")
    await act(async () => { result.current.request() })
    expect(request).not.toHaveBeenCalled()
    visibility.mockReturnValue("visible")
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")) })
    expect(request).toHaveBeenCalledTimes(1)
})
