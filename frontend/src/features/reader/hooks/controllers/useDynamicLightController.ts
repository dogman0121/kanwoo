"use client"

import { RefObject, useEffect, useState } from "react"
import { useAppSelector } from "@/lib/state/hooks"
import { selectReadingSettings } from "../../states/reading-settings/selectors"

export default function useDynamicLightController(
    imageRef: RefObject<HTMLElement | null>,
    maxImageWidth = Infinity,
    active = true
) {
    const enabled = useAppSelector(selectReadingSettings).dynamiLightEnabled && active
    const [hasSideSpace, setHasSideSpace] = useState(false)

    useEffect(() => {
        const element = imageRef.current
        if (!enabled || !element) return

        const measure = () => {
            const viewportWidth = document.documentElement.clientWidth || window.innerWidth
            const imageWidth = Math.min(element.getBoundingClientRect().width, maxImageWidth)
            setHasSideSpace(imageWidth > 0 && imageWidth < viewportWidth - 1)
        }

        measure()
        const observer = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(measure)
        observer?.observe(element)
        window.addEventListener("resize", measure)
        return () => {
            observer?.disconnect()
            window.removeEventListener("resize", measure)
        }
    }, [enabled, imageRef, maxImageWidth])

    return { enabled: enabled && hasSideSpace }
}
