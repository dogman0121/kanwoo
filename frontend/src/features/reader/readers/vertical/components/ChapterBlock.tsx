"use client"

import { Box } from "@mui/material";
import { useAppSelector } from "@/lib/state/hooks";
import { RefObject, useCallback, useMemo, useRef } from "react";
import { Chapter } from "@/types/chapter";
import ReaderPage from "@/features/reader/components/ReaderPage";
import ChapterFooterInner from "@/features/reader/components/ChapterFooterInner";
import useColorMapUrl from "@/features/reader/hooks/useColorMapUrl";
import useDynamicLightController from "@/features/reader/hooks/controllers/useDynamicLightController";
import { selectChapterBackgroundColor } from "@/features/reader/states/reader/selectors";
import { MAX_CHAPTER_WIDTH } from "@/constants/reader";
import type { PageRenderRange } from "../hooks/controllers/useRenderWindowController";
import useChapterPlaceholderController from "../hooks/controllers/useChapterPlaceholderController";

function ChapterFooter({
    chapter
}: {
    chapter: Chapter
}) {
    return (
        <Box
            sx={{
                bgcolor: "header.main",
            }}
        >
            <Box
                sx={{
                    py: 4,
                    px: 2,
                }}
            >
                <ChapterFooterInner chapter={chapter}/>
            </Box>
        </Box>
    )
}

export interface VerticalChapterProps {
    chapter: Chapter,
    disableRender?: boolean,
    pageRenderRange?: PageRenderRange,
    ref?: RefObject<HTMLElement | null> | ((el: HTMLElement | null) => void)
}

export const MAX_VERTICAL_CHAPTER_WIDTH = 800;

export default function ChapterBlock({
    chapter,
    disableRender = false,
    pageRenderRange,
    ref
}: VerticalChapterProps) {
    const pages = chapter.pages!
    const imageAreaRef = useRef<HTMLElement | null>(null)
    const { containerRef, footerRef, footerHeight, renderFooter } = useChapterPlaceholderController(disableRender)
    const pageHeightRatio = useMemo(
        () => pages?.reduce((height, page) => height + page.height / page.width, 0) ?? 0,
        [pages]
    )
    const setContainerRef = useCallback((element: HTMLElement | null) => {
        containerRef.current = element
        if (typeof ref === "function") ref(element)
        else if (ref) ref.current = element
    }, [containerRef, ref])

    const backgroundColor = useAppSelector(state => selectChapterBackgroundColor(state, chapter.id))
    
    const { enabled: dynamicLightEnabled } = useDynamicLightController(
        imageAreaRef, MAX_CHAPTER_WIDTH, !disableRender
    )
    const backgroundColorMapUrl = useColorMapUrl(
        !disableRender && dynamicLightEnabled ? chapter.background_color_map : null
    )

    if (!pages) return

    return (
        <Box
            ref={setContainerRef}
            sx={{
                bgcolor: backgroundColor
            }}
        >
            <Box
                ref={imageAreaRef}
                sx={{
                    width: "100%",
                    backgroundImage: backgroundColorMapUrl ? `url("${backgroundColorMapUrl}")` : undefined,
                    backgroundSize: "100% 100%",
                    backgroundRepeat: "no-repeat",

                    display: "flex",
                    flexDirection: "column",

                    
                }}
            >
                {disableRender ? (
                    <Box sx={{
                        width: "100%",
                        maxWidth: MAX_CHAPTER_WIDTH,
                        aspectRatio: pageHeightRatio > 0 ? `1 / ${pageHeightRatio}` : undefined,
                        mx: "auto",
                    }} />
                ) : pages.map((page, pageIndex) => (
                    <Box
                        key={`reader_chapter_${chapter.id}_page_${page.uuid}`}
                        sx={{ overflow: "hidden" }}
                    >
                        <ReaderPage
                            page={page}
                            disableRender={pageRenderRange !== undefined && (
                                pageIndex < pageRenderRange.start || pageIndex >= pageRenderRange.end
                            )}
                            style={{ width: "100%", maxWidth: MAX_CHAPTER_WIDTH, height: "auto", margin: "0 auto" }}
                        />
                    </Box>
                ))}
            </Box>
            <Box ref={footerRef} sx={{ height: renderFooter ? undefined : footerHeight ?? 0 }}>
                {renderFooter && <ChapterFooter chapter={chapter}/>}
            </Box>
        </Box>
    )
}
