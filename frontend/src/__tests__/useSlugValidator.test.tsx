import { act, renderHook } from "@testing-library/react"
import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import type { PropsWithChildren } from "react"
import useSlugValidator, { SlugInvalidReason } from "@/features/profile/hooks/use-slug-validator.hook"
import { profileClientApi } from "@/lib/fetch/features/profile/client.api"

jest.mock("@/lib/fetch/features/profile/client.api", () => ({
    profileClientApi: {checkProfileSlug: jest.fn()}
}))

function wrapper({children}: PropsWithChildren) {
    const store = configureStore({reducer: () => ({})})

    return <Provider store={store}>{children}</Provider>
}

beforeEach(() => {
    jest.useFakeTimers()
    jest.clearAllMocks()

    jest.mocked(profileClientApi.checkProfileSlug).mockResolvedValue({data: {available: true}} as never)
})

afterEach(() => {
    jest.useRealTimers()
})

test("returns the latest debounced result to every waiting caller", async () => {
    const {result} = renderHook(() => useSlugValidator(), {wrapper})
    let first!: Promise<boolean>
    let second!: Promise<boolean>

    act(() => {
        first = result.current.validate("f")
    })

    await act(async () => {
        await jest.advanceTimersByTimeAsync(200)
    })

    act(() => {
        second = result.current.validate("free")
    })

    expect(result.current.validating).toBe(true)
    expect(profileClientApi.checkProfileSlug).not.toHaveBeenCalled()

    await act(async () => {
        await jest.advanceTimersByTimeAsync(499)
    })

    expect(profileClientApi.checkProfileSlug).not.toHaveBeenCalled()

    await act(async () => {
        await jest.advanceTimersByTimeAsync(1)
    })

    await expect(first).resolves.toBe(true)
    await expect(second).resolves.toBe(true)
    expect(profileClientApi.checkProfileSlug).toHaveBeenCalledTimes(1)
    expect(profileClientApi.checkProfileSlug).toHaveBeenCalledWith("free")
    expect(result.current.isValid).toBe(true)
    expect(result.current.validating).toBe(false)
})

test.each([
    ["a".repeat(33), SlugInvalidReason.MORE_THAN_MAX_LENGTH],
    ["bad-tag", SlugInvalidReason.CONTAINS_UNALLOWED_SYMBOLS],
    ["free\n", SlugInvalidReason.CONTAINS_UNALLOWED_SYMBOLS],
    ["", SlugInvalidReason.CONTAINS_UNALLOWED_SYMBOLS]
])("rejects invalid slug %s without an API request", async (slug, reason) => {
    const {result} = renderHook(() => useSlugValidator(), {wrapper})
    let validation!: Promise<boolean>

    act(() => {
        validation = result.current.validate(slug)
    })

    await act(async () => {
        await jest.advanceTimersByTimeAsync(500)
    })

    await expect(validation).resolves.toBe(false)
    expect(result.current.invalidReason).toBe(reason)
    expect(result.current.validating).toBe(false)
    expect(profileClientApi.checkProfileSlug).not.toHaveBeenCalled()
})

test("reports a taken slug", async () => {
    jest.mocked(profileClientApi.checkProfileSlug).mockResolvedValue({data: {available: false}} as never)
    const {result} = renderHook(() => useSlugValidator(), {wrapper})
    let validation!: Promise<boolean>

    act(() => {
        validation = result.current.validate("taken")
    })

    await act(async () => {
        await jest.advanceTimersByTimeAsync(500)
    })

    await expect(validation).resolves.toBe(false)
    expect(result.current.isValid).toBe(false)
    expect(result.current.invalidReason).toBe(SlugInvalidReason.ALREADY_TAKEN)
})

test("ignores an older response while a newer check is waiting", async () => {
    let completeOld!: (value: never) => void
    jest.mocked(profileClientApi.checkProfileSlug).mockImplementationOnce(() => new Promise(resolve => {
        completeOld = resolve
    }))

    const {result} = renderHook(() => useSlugValidator(), {wrapper})

    act(() => {
        void result.current.validate("old")
    })

    await act(async () => {
        await jest.advanceTimersByTimeAsync(500)
    })

    act(() => {
        void result.current.validate("new")
    })

    await act(async () => {
        completeOld({data: {available: false}} as never)
    })

    expect(result.current.isValid).toBe(true)
    expect(result.current.validating).toBe(true)
    expect(result.current.invalidReason).toBeNull()

    await act(async () => {
        await jest.advanceTimersByTimeAsync(500)
    })

    expect(result.current.isValid).toBe(true)
    expect(result.current.validating).toBe(false)
})

test("finishes cancellation on unmount without sending a request", async () => {
    const {result, unmount} = renderHook(() => useSlugValidator(), {wrapper})
    let validation!: Promise<boolean>

    act(() => {
        validation = result.current.validate("free")
    })

    unmount()

    await expect(validation).resolves.toBe(false)
    await jest.advanceTimersByTimeAsync(500)

    expect(profileClientApi.checkProfileSlug).not.toHaveBeenCalled()
})

test("handles request errors and allows retrying the same slug", async () => {
    jest.mocked(profileClientApi.checkProfileSlug).mockRejectedValueOnce(new Error("offline"))
    const {result} = renderHook(() => useSlugValidator(), {wrapper})
    let validation!: Promise<boolean>

    act(() => {
        validation = result.current.validate("free")
    })

    await act(async () => {
        await jest.advanceTimersByTimeAsync(500)
    })

    await expect(validation).resolves.toBe(false)
    expect(result.current.isValid).toBe(false)
    expect(result.current.invalidReason).toBeNull()
    expect(result.current.validating).toBe(false)

    act(() => {
        validation = result.current.validate("free")
    })

    await act(async () => {
        await jest.advanceTimersByTimeAsync(500)
    })

    await expect(validation).resolves.toBe(true)
    expect(result.current.isValid).toBe(true)
})

test("uses the updated defaultValue without checking it through the API", async () => {
    const {result, rerender} = renderHook(({defaultValue}) => useSlugValidator(defaultValue), {
        wrapper,
        initialProps: {defaultValue: "old"}
    })

    rerender({defaultValue: "new"})

    let validation!: Promise<boolean>

    act(() => {
        validation = result.current.validate("new")
    })

    await act(async () => {
        await jest.advanceTimersByTimeAsync(500)
    })

    await expect(validation).resolves.toBe(true)
    expect(result.current.validating).toBe(false)
    expect(profileClientApi.checkProfileSlug).not.toHaveBeenCalled()
})
