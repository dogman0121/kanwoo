"use client"

import { useEffect, useState } from "react"
import type Page from "@/types/chapter/page"
import usePageLoader from "../usePageLoader"
import useColorMapUrl from "../useColorMapUrl"

export default function usePagePlaceholderController(page: Page, disabled = false) {
    const pageLoader = usePageLoader()
    const hasLink = typeof page.link === "string" && Boolean(page.link.trim())
    const [loadedImage, setLoadedImage] = useState<{ page: Page, url: string } | null>(null)
    const [renderedImage, setRenderedImage] = useState<{ page: Page, url: string } | null>(null)
    const imageUrl = loadedImage?.page === page ? loadedImage.url : null
    const isImageReady = Boolean(imageUrl && renderedImage?.page === page && renderedImage.url === imageUrl)
    const placeholderUrl = useColorMapUrl(!disabled && !isImageReady ? page.color_map : null)

    useEffect(() => {
        if (disabled || !hasLink) return

        const onPageLoaded = () => {
            const url = pageLoader?.getPageImageUrlByUUID(page.uuid)
            if (url) setLoadedImage({ page, url })
        }

        const url = pageLoader?.getPageImageUrlByUUID(page.uuid)
        if (url) {
            setLoadedImage({ page, url })
        } else {
            pageLoader?.addLoadingCallback(page, onPageLoaded)
        }

        return () => pageLoader?.removeLoadingCallback(page, onPageLoaded)
    }, [disabled, hasLink, page, pageLoader])

    const onImageLoaded = () => {
        if (imageUrl) setRenderedImage({ page, url: imageUrl })
    }

    return { imageUrl, isImageReady, placeholderUrl, onImageLoaded }
}
