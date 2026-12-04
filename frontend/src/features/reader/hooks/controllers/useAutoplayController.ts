"use client"

import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { useCallback, useState } from "react"
import { selectAutoScrollEnabled, startAutoScroll, stopAutoScroll } from "../../states/ui/slice"

export default function useAutoplayController() {
    const dispatch = useAppDispatch()
    const enabled = useAppSelector(selectAutoScrollEnabled)
    const [paused, setPaused] = useState(false)

    const start = useCallback(() => { dispatch(startAutoScroll()) }, [dispatch])
    const stop = useCallback(() => { dispatch(stopAutoScroll()) }, [dispatch])
    const pause = useCallback(() => setPaused(true), [])
    const resume = useCallback(() => setPaused(false), [])

    return { enabled, paused, start, stop, pause, resume }
}
