"use client"

import { Box } from "@mui/material"
import { useEffect } from "react"
import "@/lib/yandex_ad/types"

const blockId = "R-A-20604688-1"
const containerId = "yandex_rtb_R-A-20604688-1"

export default function Advertisement() {
    useEffect(() => {
        let active = true
        let rendered = false
        const target = { blockId, renderTo: containerId }

        const queue = (window.yaContextCb ??= [] as Array<() => void>)
        queue.push(() => {
            if (!active || !window.Ya) return
            window.Ya.Context.AdvManager.render(target)
            rendered = true
        })

        return () => {
            active = false
            if (rendered) window.Ya?.Context.AdvManager.destroy(target)
        }
    }, [])

    return (
        <Box
            id={containerId}
            sx={{ minHeight: "100px", width: "100%", mx: "auto" }}
        />
    )
}
