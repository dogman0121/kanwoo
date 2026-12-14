"use client"

import { Box } from "@mui/material";
import { useAppSelector } from "@/lib/state/hooks";
import { RefObject, useRef } from "react";
import { Chapter } from "@/types/chapter";
import ReaderPage from "@/features/reader/components/ReaderPage";
import ChapterFooterInner from "@/features/reader/components/ChapterFooterInner";
import useColorMapUrl from "@/features/reader/hooks/useColorMapUrl";
import useDynamicLightController from "@/features/reader/hooks/controllers/useDynamicLightController";
import { selectChapterBackgroundColor } from "@/features/reader/states/reader/selectors";
import { MAX_CHAPTER_WIDTH } from "@/constants/reader";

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
    ref?: RefObject<HTMLElement> | ((el: HTMLElement) => void)
}

export const MAX_VERTICAL_CHAPTER_WIDTH = 800;

export default function ChapterBlock({
    chapter,
    ref
}: VerticalChapterProps) {
    const pages = chapter.pages!
    const backgroundColor = useAppSelector(state => selectChapterBackgroundColor(state, chapter.id))
    const imageAreaRef = useRef<HTMLElement | null>(null)
    const { enabled: dynamicLightEnabled } = useDynamicLightController(imageAreaRef, MAX_CHAPTER_WIDTH)
    const backgroundColorMapUrl = useColorMapUrl(dynamicLightEnabled ? chapter.background_color_map : null)

    if (!pages) return

    return (
        <Box
            ref={ref}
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
                {pages.map((page) => (
                    <Box
                        key={`reader_chapter_${chapter.id}_page_${page.uuid}`}
                        sx={{ overflow: "hidden" }}
                    >
                        <ReaderPage
                            page={page}
                            style={{ width: "100%", maxWidth: MAX_CHAPTER_WIDTH, height: "auto", margin: "0 auto" }}
                        />
                    </Box>
                ))}
            </Box>
            <ChapterFooter chapter={chapter}/>
        </Box>
    )
}
