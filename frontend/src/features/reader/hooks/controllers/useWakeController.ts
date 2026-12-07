"use client"

import { useCallback, useEffect, useRef } from "react"

export default function useWakeController() {
    const sentinel = useRef<WakeLockSentinel | null>(null)

    const wanted = useRef(false)
    const mounted = useRef(false)

    const pending = useRef(false)
    const generation = useRef(0)

    const releaseCurrent = useCallback(() => {
        generation.current += 1

        const current = sentinel.current
        sentinel.current = null

        if (current && !current.released) void current.release().catch(() => {})
    }, [])

    const acquire = useCallback(async function acquire() {
        if (!mounted.current || !wanted.current) return
        if (document.visibilityState !== "visible") return
        if (!("wakeLock" in navigator)) return
        if (pending.current || sentinel.current) return

        const requestedGeneration = generation.current
        pending.current = true

        try {
            const current = await navigator.wakeLock.request("screen")

            const requestIsOutdated = requestedGeneration !== generation.current
            const shouldRelease = !mounted.current || !wanted.current || requestIsOutdated ||
                document.visibilityState !== "visible"

            if (shouldRelease) {
                await current.release()
                return
            }

            if (current.released) return

            sentinel.current = current
            current.addEventListener("release", () => {
                if (sentinel.current === current) sentinel.current = null
            }, { once: true })
        } catch {
            // Screen wake lock is optional: unsupported policies or power saving must not interrupt reading.
        } finally {
            pending.current = false

            // A pause/resume or visibility change may have happened while the request was pending.
            if (requestedGeneration !== generation.current) void acquire()
        }
    }, [])

    const request = useCallback(() => {
        wanted.current = true

        acquire()
    }, [acquire])

    const release = useCallback(() => {
        wanted.current = false

        releaseCurrent()
    }, [releaseCurrent])

    useEffect(() => {
        mounted.current = true

        const handleVisibilityChange = () => {
            if (document.visibilityState === "visible") void acquire()
            else releaseCurrent()
        }

        document.addEventListener("visibilitychange", handleVisibilityChange)

        return () => {
            mounted.current = false

            release()
            document.removeEventListener("visibilitychange", handleVisibilityChange)
        }
    }, [acquire, release, releaseCurrent])

    return { request, release }
}
