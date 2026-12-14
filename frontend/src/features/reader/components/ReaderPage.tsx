"use client"

import { CSSProperties, RefObject, useEffect, useState } from "react"
import Page from "@/types/chapter/page"
import { Box } from "@mui/material"
import Image from "next/image"
import usePageLoader from "../hooks/usePageLoader"
import useColorMapUrl from "../hooks/useColorMapUrl"

export interface ReaderPageProps {
    page: Page,
    style?: CSSProperties,
    disableRender?: boolean,
    ref?: RefObject<HTMLElement | null>
}

export default function ReaderPage({
    page,
    style,
    disableRender,
    ref
}: ReaderPageProps) {
    const pageLoader = usePageLoader()
    const hasLink = typeof page.link === "string" && Boolean(page.link.trim())

    const colorMapUrl = useColorMapUrl(page.color_map)
    const [loadedImage, setLoadedImage] = useState<{ page: Page, url: string } | null>(null)
    const [renderedImageUrl, setRenderedImageUrl] = useState<string | null>(null)
    const imageUrl = loadedImage?.page === page ? loadedImage.url : null
    const isImageReady = Boolean(imageUrl && renderedImageUrl === imageUrl)
    const aspectRatio = `${page.width} / ${page.height}`

    useEffect(() => {
        if (!hasLink) return

        const onPageLoaded = () => {
            const imageUrl = pageLoader?.getPageImageUrlByUUID(page.uuid)
            if (imageUrl) setLoadedImage({ page, url: imageUrl })
        }

        const imageUrl = pageLoader?.getPageImageUrlByUUID(page.uuid)
        if (imageUrl) {
            setLoadedImage({ page, url: imageUrl })
        } else {
            pageLoader?.addLoadingCallback(page, onPageLoaded)
        }

        return () => {
            pageLoader?.removeLoadingCallback(page, onPageLoaded)
        }
    }, [hasLink, page, pageLoader])

    return (
        <Box
            ref={ref}
            style={{ aspectRatio, ...style }}
            sx={{
                position: "relative",
                isolation: "isolate",
                "&::before": colorMapUrl && !disableRender ? {
                    content: '\"\"',
                    position: "absolute",
                    inset: 0,
                    backgroundImage: `url("${colorMapUrl}")`,
                    backgroundSize: "100% 100%",
                    transform: "scaleX(1.3)",
                    filter: "blur(20px)",
                    zIndex: -1,
                } : undefined,
            }}
        >
            <Box sx={{ position: "absolute", inset: 0, overflow: "hidden" }}>
                {!disableRender && colorMapUrl && !isImageReady && (
                    <Box
                        role="img"
                        aria-label="Страница загружается"
                        sx={{
                            position: "absolute",
                            inset: 0,
                            backgroundImage: `url("${colorMapUrl}")`,
                            backgroundSize: "100% 100%",
                            filter: "blur(6px)",
                        }}
                    />
                )}
                {!disableRender && hasLink && imageUrl && (
                    <Image
                        alt="Страница"
                        width={page.width}
                        height={page.height}
                        draggable={false}
                        onDragStart={() => false}
                        src={imageUrl}
                        onLoad={() => setRenderedImageUrl(imageUrl)}
                        style={{
                            position: "relative",
                            width: "100%",
                            height: "100%",
                            display: "block",
                            userSelect: "none",
                            WebkitUserSelect: "none",
                            opacity: isImageReady ? 1 : 0,
                        }}
                    />
                )}
            </Box>
        </Box>
    )
}
