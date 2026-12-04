"use client"

import { AUTO_SCROLL_PIXELS_PER_SECOND } from "@/constants/reader"
import { useAppSelector } from "@/lib/state/hooks"
import { selectCurrentChapterId, selectInitialized, selectReadingProcent } from "@/features/reader/states/reader/selectors"
import ChapterBlock from "./ChapterBlock"
import { Box } from "@mui/material"
import useScrollController from "../hooks/controllers/useScrollController"
import OffsetContainer from "@/features/reader/components/ui/OffsetContainer"
import { NavigationButtonsShadow } from "@/features/reader/components/NavigationButtons"
import { selectOffsetEnabled } from "@/features/reader/states/ui/slice"
import type { Chapter } from "@/types/chapter"
import useNavigationController from "@/features/reader/hooks/controllers/useNavigationController"
import type { ReaderAutoScrollProps } from "@/features/reader/interfaces/reader"
import { useEffect, useRef } from "react"

export interface VerticalScreenProps extends ReaderAutoScrollProps {
    chapters: Chapter[]
    infinityChapter: boolean
    autoScrollEnabled: boolean
    onProgressChanged: (chapterIdx: number, pageNumber: number, procent: number) => void
    onLoadNextChapter: (chapter: Chapter) => void
    onChapterEnd: (chapter: Chapter) => void
}

export default function VerticalScreen({
    chapters,
    infinityChapter,
    autoScrollEnabled,
    autoScrollRunning,
    autoScrollSpeed,
    onAutoScrollEnd,
    onProgressChanged,
    onLoadNextChapter,
    onChapterEnd
}: VerticalScreenProps) {
    const readerInitialized = useAppSelector(selectInitialized)
    const readingProcent = useAppSelector(selectReadingProcent)
    const currentChapterId = useAppSelector(selectCurrentChapterId)
    const { open, close, toggle } = useNavigationController()
    const lastAutoScrollY = useRef<number | null>(null)

    const handleClick = () => {
        toggle()
    }

    const handleScroll = () => {
        if (window.scrollY === lastAutoScrollY.current) return

        lastAutoScrollY.current = null
        close()
    }

    const { playgroundRef, chaptersRef } = useScrollController({
        chapters,
        readerInitialized,
        readingProcent,
        disableInfinityChapter: !infinityChapter,
        onLoadNextChapter,
        onChapterEnd,
        onTopReached: open,
        onTopLeaved: autoScrollEnabled ? undefined : open,
        onBottomReached: open,
        onBottomLeaved: autoScrollEnabled ? undefined : open,
        onClick: handleClick,
        onScroll: autoScrollEnabled ? undefined : handleScroll,
        onProgressChanged
    })

    const offsetEnabled = useAppSelector(selectOffsetEnabled)

    useEffect(() => {
        if (!autoScrollRunning || !readerInitialized || currentChapterId == null) return

        let frameId: number
        let previousTime: number | undefined
        let pendingDistance = 0

        const tick = (time: number) => {
            const chapter = chaptersRef.current.get(currentChapterId)
            const remaining = Math.min(
                chapter?.getBoundingClientRect().bottom ?? Infinity,
                document.documentElement.scrollHeight - window.scrollY
            ) - window.innerHeight

            if (remaining <= 1) {
                onAutoScrollEnd()
                return
            }

            pendingDistance += Math.min(time - (previousTime ?? time), 50) * AUTO_SCROLL_PIXELS_PER_SECOND * autoScrollSpeed / 1000
            previousTime = time
            const distance = Math.min(Math.floor(pendingDistance), remaining)
            if (distance >= 1) {
                const previousScrollY = window.scrollY
                window.scrollBy({ top: distance, behavior: "instant" })
                if (window.scrollY !== previousScrollY) lastAutoScrollY.current = window.scrollY
                pendingDistance -= distance
            }

            frameId = window.requestAnimationFrame(tick)
        }

        frameId = window.requestAnimationFrame(tick)
        return () => window.cancelAnimationFrame(frameId)
    }, [autoScrollRunning, autoScrollSpeed, chaptersRef, currentChapterId, onAutoScrollEnd, readerInitialized])

    return (
        <Box ref={playgroundRef}>
            <OffsetContainer offsetEnabled={offsetEnabled}>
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
