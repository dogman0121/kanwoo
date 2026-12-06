export class PromiseDebounceCancelledError extends Error {
    constructor() {
        super("Отложенный вызов отменён")
        this.name = "PromiseDebounceCancelledError"
    }
}

interface PendingCall<TResult> {
    promise: Promise<TResult>
    resolve: (value: TResult | PromiseLike<TResult>) => void
    reject: (reason: unknown) => void
}

export default function promiseDebounce<TArgs extends unknown[], TResult>(
    callback: (...args: TArgs) => TResult,
    delay: number
) {
    let timer: ReturnType<typeof setTimeout> | null = null
    let pendingCall: PendingCall<Awaited<TResult>> | null = null

    function createPendingCall(): PendingCall<Awaited<TResult>> {
        let resolve!: PendingCall<Awaited<TResult>>["resolve"]
        let reject!: PendingCall<Awaited<TResult>>["reject"]

        const promise = new Promise<Awaited<TResult>>((resolvePromise, rejectPromise) => {
            resolve = resolvePromise
            reject = rejectPromise
        })

        return {promise, resolve, reject}
    }

    function debounced(...args: TArgs): Promise<Awaited<TResult>> {
        if (timer !== null) {
            clearTimeout(timer)
        }

        // Пока таймер не сработал, все вызовы ожидают общий результат.
        if (pendingCall === null) {
            pendingCall = createPendingCall()
        }

        const currentCall = pendingCall

        timer = setTimeout(async () => {
            // Следующий вызов получит собственный Promise, даже если этот ещё выполняется.
            timer = null
            pendingCall = null

            try {
                const result = await callback(...args)

                currentCall.resolve(result)
            } catch (error) {
                currentCall.reject(error)
            }
        }, delay)

        return currentCall.promise
    }

    debounced.cancel = () => {
        if (timer === null) {
            return
        }

        clearTimeout(timer)
        timer = null

        const cancelledCall = pendingCall
        pendingCall = null

        cancelledCall?.reject(new PromiseDebounceCancelledError())
    }

    return debounced
}
