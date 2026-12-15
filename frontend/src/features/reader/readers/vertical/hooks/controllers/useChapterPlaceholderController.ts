"use client"

import { useLayoutEffect, useRef, useState } from "react"

// Measure the footer before replacing it, including after a container resize.
export default function useChapterPlaceholderController(disableRender: boolean) {
    const containerRef = useRef<HTMLElement | null>(null)
    const footerRef = useRef<HTMLElement | null>(null)
    const [footerHeight, setFooterHeight] = useState<number | null>(null)
    const renderFooter = !disableRender || footerHeight === null

    useLayoutEffect(() => {
        const container = containerRef.current
        if (!container || typeof ResizeObserver === "undefined") return
        let width = container.getBoundingClientRect().width
        const observer = new ResizeObserver(() => {
            const nextWidth = container.getBoundingClientRect().width
            if (nextWidth !== width) {
                width = nextWidth
                setFooterHeight(null)
            }
        })
        observer.observe(container)
        return () => observer.disconnect()
    }, [])

    useLayoutEffect(() => {
        const footer = footerRef.current
        if (!renderFooter || !footer) return
        const measure = () => setFooterHeight(footer.getBoundingClientRect().height)
        measure()
        if (typeof ResizeObserver === "undefined") return
        const observer = new ResizeObserver(measure)
        observer.observe(footer)
        return () => observer.disconnect()
    }, [renderFooter])

    return { containerRef, footerRef, footerHeight, renderFooter }
}
