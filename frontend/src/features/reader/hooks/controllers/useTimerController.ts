import { useCallback, useLayoutEffect, useRef } from "react"

export default function useTimerController(onElapsed: () => void) {
    const callback = useRef(onElapsed)
    const timer = useRef<number | undefined>(undefined)

    useLayoutEffect(() => {
        callback.current = onElapsed
    }, [onElapsed])

    const cancel = useCallback(() => {
        window.clearTimeout(timer.current)
        timer.current = undefined
    }, [])

    const schedule = useCallback((delay: number) => {
        cancel()
        timer.current = window.setTimeout(() => {
            timer.current = undefined
            callback.current()
        }, delay)
    }, [cancel])

    useLayoutEffect(() => cancel, [cancel])

    return { schedule, cancel }
}
