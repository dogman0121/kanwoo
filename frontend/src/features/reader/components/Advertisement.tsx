"use client"

import YandexAdvertisementBlock from "@/lib/yandex-ad/YandexAdvertisementBlock"
import { useId } from "react"

export default function Advertisement() {
    const instanceId = useId()

    return (
        <YandexAdvertisementBlock
            blockId="R-A-20604688-1"
            containerId={`yandex_rtb_R-A-20604688-1-${instanceId}`}
        />
    )
}
