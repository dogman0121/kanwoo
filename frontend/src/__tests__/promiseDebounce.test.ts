import promiseDebounce, { PromiseDebounceCancelledError } from "@/lib/promise-debounce.util"

beforeEach(() => {
    jest.useFakeTimers()
})

afterEach(() => {
    jest.useRealTimers()
})

test("shares a Promise during the delay and passes the latest arguments separately", async () => {
    const callback = jest.fn((name: string, count: number) => name.repeat(count))
    const debounced = promiseDebounce(callback, 500)

    const first = debounced("old", 1)
    await jest.advanceTimersByTimeAsync(200)
    const second = debounced("new", 2)

    expect(second).toBe(first)

    await jest.advanceTimersByTimeAsync(499)
    expect(callback).not.toHaveBeenCalled()

    await jest.advanceTimersByTimeAsync(1)

    expect(callback).toHaveBeenCalledTimes(1)
    expect(callback).toHaveBeenCalledWith("new", 2)
    await expect(first).resolves.toBe("newnew")
    await expect(second).resolves.toBe("newnew")
})

test("waits for the asynchronous callback to complete", async () => {
    let complete!: (value: number) => void
    const callback = jest.fn(() => new Promise<number>(resolve => {
        complete = resolve
    }))

    const debounced = promiseDebounce(callback, 500)
    const result: Promise<number> = debounced()
    const onResolved = jest.fn()
    void result.then(onResolved)

    await jest.advanceTimersByTimeAsync(500)

    expect(callback).toHaveBeenCalledTimes(1)
    expect(onResolved).not.toHaveBeenCalled()

    complete(42)

    await expect(result).resolves.toBe(42)
})

test.each(["sync", "async"])("rejects on a %s callback error and allows retrying", async mode => {
    const error = new Error("Failed")
    const callback = jest.fn(() => {
        if (mode === "sync") {
            throw error
        }

        return Promise.reject(error)
    })

    const debounced = promiseDebounce(callback, 500)
    const first = debounced()
    const firstAssertion = expect(first).rejects.toBe(error)

    await jest.advanceTimersByTimeAsync(500)
    await firstAssertion

    const second = debounced()
    const secondAssertion = expect(second).rejects.toBe(error)

    expect(second).not.toBe(first)

    await jest.advanceTimersByTimeAsync(500)
    await secondAssertion

    expect(callback).toHaveBeenCalledTimes(2)
})

test("cancel rejects the waiting Promise, prevents execution, and allows a new call", async () => {
    const callback = jest.fn((value: string) => value)
    const debounced = promiseDebounce(callback, 500)
    const cancelled = debounced("cancelled")
    const assertion = expect(cancelled).rejects.toBeInstanceOf(PromiseDebounceCancelledError)

    debounced.cancel()
    debounced.cancel()

    await assertion
    await jest.advanceTimersByTimeAsync(500)

    expect(callback).not.toHaveBeenCalled()

    const next = debounced("next")
    await jest.advanceTimersByTimeAsync(500)

    await expect(next).resolves.toBe("next")
})

test("keeps running and newly scheduled calls independent", async () => {
    let completeFirst!: (value: string) => void

    const callback = jest.fn((value: string): Promise<string> => {
        if (value === "first") {
            return new Promise(resolve => {
                completeFirst = resolve
            })
        }

        return Promise.resolve(value)
    })

    const debounced = promiseDebounce(callback, 500)
    const first = debounced("first")

    await jest.advanceTimersByTimeAsync(500)

    const second = debounced("second")
    expect(second).not.toBe(first)

    await jest.advanceTimersByTimeAsync(500)
    await expect(second).resolves.toBe("second")

    debounced.cancel()
    completeFirst("first")

    await expect(first).resolves.toBe("first")
})
