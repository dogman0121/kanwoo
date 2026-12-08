"use client"

import { Box } from "@mui/material"
import { useEffect } from "react"
import "./types"

interface YandexAdvertisementBlockProps {
    /** ID рекламного блока в РСЯ. */
    blockId: string
    /** ID HTML-контейнера, в который Яндекс вставит рекламу. */
    containerId: string
}

export default function YandexAdvertisementBlock({ blockId, containerId }: YandexAdvertisementBlockProps) {
    useEffect(() => {
        let isMounted = true
        let hasRendered = false
        const advertisement = { blockId, renderTo: containerId }

        // Очередь выполнит вызов рекламы после загрузки SDK Яндекса.
        const renderQueue = (window.yaContextCb ??= [] as Array<() => void>)
        renderQueue.push(() => {
            if (!isMounted || !window.Ya) return

            window.Ya.Context.AdvManager.render(advertisement)
            hasRendered = true
        })

        return () => {
            isMounted = false
            if (hasRendered) window.Ya?.Context.AdvManager.destroy(advertisement)
        }
    }, [blockId, containerId])

    return (
        <Box
            id={containerId}
            sx={{ minHeight: "100px", width: "100%", mx: "auto" }}
        />
    )
}
