"use client"

import { useEffect, useState } from "react"
import base64ToFile from "@/lib/base64ToFile"

export default function useColorMapUrl(base64?: string | null) {
    const [colorMap, setColorMap] = useState<{ base64: string, url: string } | null>(null)

    useEffect(() => {
        setColorMap(null)
        if (!base64) return

        let file: File
        try {
            file = base64ToFile(base64, "color-map.webp", "image/webp")
        } catch {
            return
        }

        const url = URL.createObjectURL(file)
        setColorMap({ base64, url })

        return () => URL.revokeObjectURL(url)
    }, [base64])

    return colorMap && colorMap.base64 === base64 ? colorMap.url : null
}
