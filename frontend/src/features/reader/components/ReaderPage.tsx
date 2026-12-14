"use client"

import { CSSProperties, RefObject, useCallback, useRef } from "react"
import Page from "@/types/chapter/page"
import { Box } from "@mui/material"
import Image from "next/image"
import useColorMapUrl from "../hooks/useColorMapUrl"
import useDynamicLightController from "../hooks/controllers/useDynamicLightController"
import usePagePlaceholderController from "../hooks/controllers/usePagePlaceholderController"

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
    const imageRef = useRef<HTMLElement | null>(null)
    const setImageRef = useCallback((element: HTMLElement | null) => {
        imageRef.current = element
        if (ref) ref.current = element
    }, [ref])
    const { enabled: dynamicLightEnabled } = useDynamicLightController(imageRef)
    const colorMapUrl = useColorMapUrl(!disableRender && dynamicLightEnabled ? page.color_map : null)
    const { imageUrl, isImageReady, placeholderUrl, onImageLoaded } = usePagePlaceholderController(page, disableRender)
    const aspectRatio = `${page.width} / ${page.height}`

    return (
        <Box
            ref={setImageRef}
            style={{ aspectRatio, ...style }}
            sx={{
                position: "relative",
                isolation: "isolate",
                "&::before": colorMapUrl && !disableRender && dynamicLightEnabled ? {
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
                {!disableRender && placeholderUrl && (
                    <Box
                        role="img"
                        aria-label="Страница загружается"
                        sx={{
                            position: "absolute",
                            inset: 0,
                            backgroundImage: `url("${placeholderUrl}")`,
                            backgroundSize: "100% 100%",
                            filter: "blur(6px)",
                        }}
                    />
                )}
                {!disableRender && imageUrl && (
                    <Image
                        alt="Страница"
                        width={page.width}
                        height={page.height}
                        draggable={false}
                        onDragStart={() => false}
                        src={imageUrl}
                        onLoad={onImageLoaded}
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
