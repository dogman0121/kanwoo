"use client"

import { useAppSelector } from "@/lib/state/hooks"
import { selectInitialized, selectReadingProcent } from "@/features/reader/states/reader/selectors"
import ChapterBlock from "./ChapterBlock"
import { Box } from "@mui/material"
import useScrollController from "../hooks/controllers/useScrollController"
import OffsetContainer from "@/features/reader/components/ui/OffsetContainer"
import { NavigationButtonsShadow } from "@/features/reader/components/NavigationButtons"
import { selectOffsetEnabled } from "@/features/reader/states/reader.slice"
import type { Chapter } from "@/types/chapter"
import useNavigationController from "@/features/reader/hooks/controllers/useNavOpen"
import { selectInfinityChapter } from "@/features/reader/states/reading-settings/selectors"

export interface VerticalScreenProps {
    chapters: Chapter[]
    onProgressChanged: (chapterIdx: number, pageNumber: number, procent: number) => void
    onLoadNextChapter: (chapter: Chapter) => void
    onChapterEnd: (chapter: Chapter) => void
}

export default function VerticalScreen({
    chapters,
    onProgressChanged,
    onLoadNextChapter,
    onChapterEnd
}: VerticalScreenProps) {
    const readerInitialized = useAppSelector(selectInitialized)
    const readingProcent = useAppSelector(selectReadingProcent)
    const infinityChapter = useAppSelector(selectInfinityChapter)
    const { open, close, toggle } = useNavigationController()

    const {
        playgroundRef,
        chaptersRef
    } = useScrollController({
        chapters,
        readerInitialized,
        readingProcent,
        disableInfinityChapter: !infinityChapter,
        onLoadNextChapter,
        onChapterEnd,
        onTopReached: open,
        onTopLeaved: open,
        onBottomReached: open,
        onBottomLeaved: open,
        onClick: toggle,
        onScroll: close,
        onProgressChanged
    })

    const offsetEnabled = useAppSelector(selectOffsetEnabled)

    return (
        <Box
            ref={playgroundRef}
        >
            <OffsetContainer ref={playgroundRef} offsetEnabled={offsetEnabled}>
                {chapters.map((chapter) => (
                    <ChapterBlock 
                        key={`chapter_page_chapter_${chapter.id}`}
                        chapter={chapter}
                        ref={(node) => {
                            if (node) {
                                chaptersRef.current.set(chapter.id, node)
                            } else {
                                chaptersRef.current.delete(chapter.id)
                            }
                        }}
                    />
                ))}
                <Box sx={{
                    bgcolor: "header.main",
                }}>
                    <NavigationButtonsShadow />
                </Box>
            </OffsetContainer>
        </Box>
    )
}