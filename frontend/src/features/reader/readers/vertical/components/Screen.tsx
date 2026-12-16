"use client"

import { useAppSelector } from "@/lib/state/hooks"
import { selectCurrentChapterIndex, selectCurrentPageNumber, selectInitialized, selectReadingProcent } from "@/features/reader/states/reader/selectors"
import ChapterBlock from "./ChapterBlock"
import { Box } from "@mui/material"
import useScrollController from "../hooks/controllers/useScrollController"
import OffsetContainer from "@/features/reader/components/ui/OffsetContainer"
import { NavigationButtonsShadow } from "@/features/reader/components/NavigationButtons"
import { selectOffsetEnabled } from "@/features/reader/states/ui/slice"
import type { Chapter } from "@/types/chapter"
import useNavigationController from "@/features/reader/hooks/controllers/useNavigationController"
import useAutoplayController from "@/features/reader/hooks/controllers/useAutoplayController"
import AutoplayConfirmation from "@/features/reader/components/AutoplayConfirmation"
import useTimerController from "@/features/reader/hooks/controllers/useTimerController"
import { selectReadingSettings } from "@/features/reader/states/reading-settings/selectors"
import { useEffect, useRef, useState } from "react"
import useWakeController from "@/features/reader/hooks/controllers/useWakeController"
import useRenderWindowController from "../hooks/controllers/useRenderWindowController"

export interface VerticalScreenProps {
    chapters: Chapter[]
    infinityChapter: boolean
    onProgressChanged: (chapterIdx: number, pageNumber: number, procent: number) => void
    onLoadNextChapter: (chapter: Chapter) => void | Promise<void>
    onChapterEnd: (chapter: Chapter) => void
}

export default function VerticalScreen({
    chapters,
    infinityChapter,
    onProgressChanged,
    onLoadNextChapter,
    onChapterEnd
}: VerticalScreenProps) {
    const [manualScrolling, setManualScrolling] = useState(false)
    const touchHeld = useRef(false)

    const readerInitialized = useAppSelector(selectInitialized)
    const readingProcent = useAppSelector(selectReadingProcent)
    const { autoScrollSpeed } = useAppSelector(selectReadingSettings)
    const offsetEnabled = useAppSelector(selectOffsetEnabled)
    const currChapterIdx = useAppSelector(selectCurrentChapterIndex)
    const currentPageNumber = useAppSelector(selectCurrentPageNumber)
    const { getChapterRenderProps } = useRenderWindowController(chapters, currChapterIdx, currentPageNumber)

    const { navOpen, overlayOpen, open, close, toggle } = useNavigationController()
    const autoplay = useAutoplayController()
    const { 
        schedule: scheduleScrollResume, 
        cancel: cancelScrollResume 
    } = useTimerController(() => setManualScrolling(false))
    // AUTOPLAY-005. Остановка на паузу при открытии навигации
    
    const running = readerInitialized && chapters.length > 0 && autoplay.enabled &&
        !autoplay.paused && !manualScrolling && !navOpen && !overlayOpen
    const { request: requestWake, release: releaseWake } = useWakeController()
   
   
    useEffect(() => {
        if (running) requestWake()
        else releaseWake()
    }, [running, requestWake, releaseWake])

    function preloadNextChapter(chapter: Chapter) {
        if (!infinityChapter || chapter.next_chapter_id == null) return

        // AUTOPLAY-002. Прогрузка следующей главы
        void Promise.resolve(onLoadNextChapter(chapter)).catch(() => {
            autoplay.stop()
            open()
        })
    }

    function handleDocumentEnd() {
        const lastChapter = chapters.at(-1)
        if (lastChapter) preloadNextChapter(lastChapter)
        if (!lastChapter || !infinityChapter || lastChapter.next_chapter_id == null) {
            // AUTOPLAY-004. Конец главы
            autoplay.stop()
            open()
        }
    }

    // AUTOPLAY-001. Пауза прокрутки
    const handleScrollInput = () => {
        if (!autoplay.enabled) return
        setManualScrolling(true)
        if (!touchHeld.current) scheduleScrollResume(180)
    }

    const handleTouchStart = () => {
        touchHeld.current = true
        cancelScrollResume()
        handleScrollInput()
    }

    const handleTouchEnd = () => {
        touchHeld.current = false
        if (autoplay.enabled) handleScrollInput()
        else setManualScrolling(false)
    }

    const handleScroll = (automatic: boolean) => {
        if (automatic) return
        handleScrollInput()
        close()
    }

    const { playgroundRef, chaptersRef } = useScrollController({
        chapters,
        readerInitialized,
        readingProcent,
        automaticScroll: running,
        automaticScrollSpeed: autoScrollSpeed,
        onAutomaticScrollEnd: handleDocumentEnd,
        onNearDocumentEnd: preloadNextChapter,
        onChapterEnd,
        onTopReached: autoplay.enabled ? undefined : open,
        onTopLeaved: autoplay.enabled ? undefined : open,
        onBottomReached: autoplay.enabled ? undefined : open,
        onBottomLeaved: autoplay.enabled ? undefined : open,
        onClick: toggle,
        onScroll: handleScroll,
        onProgressChanged
    })

    return (
        <>
            <AutoplayConfirmation
                enabled={autoplay.enabled}
                running={running}
                onPause={autoplay.pause}
                onResume={autoplay.resume}
                onStop={() => {
                    autoplay.stop()
                    open()
                }}
            />
            <Box
                ref={playgroundRef}
                sx={{
                    contentVisibility: "auto",
                    containIntrinsicBlockSize: "50000px",
                }}
                onWheel={handleScrollInput}
                onTouchStart={handleTouchStart}
                onTouchEnd={handleTouchEnd}
                onTouchCancel={handleTouchEnd}
            >
                <OffsetContainer offsetEnabled={offsetEnabled}>
                    {chapters.map((chapter, idx) => (
                        <ChapterBlock
                            key={`chapter_page_chapter_${chapter.id}`}
                            chapter={chapter}
                            {...getChapterRenderProps(idx)}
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
        </>
    )
}
