"use client"

import { Box, BoxProps, styled } from "@mui/material"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import ReaderPage, { ReaderPageProps } from "../../../components/ReaderPage"
import useSwipeController from "@/features/reader/readers/horizontal/hooks/controllers/useSwipeController"
import ChapterFooter from "./ChapterFooter"
import OffsetContainer from "@/features/reader/components/ui/OffsetContainer"
import { selectEndOfChapterReached, selectOffsetEnabled, setEndOfChapterReached } from "@/features/reader/states/ui/slice"
import useNavigationController from "@/features/reader/hooks/controllers/useNavigationController"
import {
    selectChapterBackgroundColor,
    selectChapterDefaultReadingMode,
    selectCurrentChapterIndex,
    selectCurrentPageNumber,
    selectInitialized
} from "@/features/reader/states/reader/selectors"
import usePageController from "../hooks/controllers/usePageController"
import useAutoplayController from "@/features/reader/hooks/controllers/useAutoplayController"
import AutoplayConfirmation from "@/features/reader/components/AutoplayConfirmation"
import useTimerController from "@/features/reader/hooks/controllers/useTimerController"
import { AUTO_SCROLL_PAGE_INTERVAL_MS } from "@/constants/reader"
import { selectReadingSettings } from "@/features/reader/states/reading-settings/selectors"
import { useEffect, useLayoutEffect } from "react"
import useWakeController from "@/features/reader/hooks/controllers/useWakeController"
import type { Chapter } from "@/types/chapter"
import { ReadingModeEnum } from "@/features/translations/entities/reading-mode.enum"

function PageContainer({ chapterId, sx, ...props }: BoxProps & { chapterId: number }) {
    const backgroundColor = useAppSelector(state => selectChapterBackgroundColor(state, chapterId))

    return (
        <Box
            sx={{
                width: "var(--page-width)",
                minHeight: "100%",
                overflow: "hidden",

                position: "relative",

                flexShrink: 0,
                flexGrow: 0,
                // Цвет заднего фона
                backgroundColor,
                ...sx
            }}
            {...props} 
        />
    )
}

const StyledReaderPage = ({ chapterId, page, style, ...props }: ReaderPageProps & { chapterId: number }) => {
    const defaultReadingMode = useAppSelector(state => selectChapterDefaultReadingMode(state, chapterId))
    const dynamicLightAvailable = defaultReadingMode !== ReadingModeEnum.HORIZONTAL

    return (
        <ReaderPage 
            page={page}
            dynamicLightAvailable={dynamicLightAvailable}
            style={{
                margin: "0 auto",
                display: "block",

                maxWidth: "100%",
                maxHeight: "100%",
                width: `min(100%, ${100 * page.width / page.height}dvh)`,
                height: "auto",

                position: "absolute",
                left: "50%",
                top: "50%",

                transform: "translate(-50%, -50%)",
                
                ...style
            }} 
            {...props}
        />
    )
}

const HorizontalReaderContainer = styled(OffsetContainer)(({theme}) => ({
    "--page-width": "100vw",

    overflowX: "hidden",
    position: "relative",

    height: "100dvh",
    maxWidth: "100%",

    isolation: "isolate", 
    backfaceVisibility: "hidden",
    willChange: "transform", 

    touchAction: "none",
    userSelect: "none",
    WebkitUserSelect: "none",
    WebkitTouchCallout: "none",
    WebkitUserDrag: "none",
    overscrollBehavior: "contain",

    transition: theme.transitions.create('--page-width', {
        easing: theme.transitions.easing.sharp,
        duration: theme.transitions.duration.leavingScreen,
    }),

    "@property --page-width": {
        syntax: '"<length>"',
        inherits: "true",
        initialValue: "0px",
    },

    variants: [
        {
            props: ({offsetEnabled}) => offsetEnabled,
            style: {
                "--page-width": "calc(100vw - 400px)",

                transition: theme.transitions.create('--page-width', {
                    easing: theme.transitions.easing.easeOut,
                    duration: theme.transitions.duration.enteringScreen,
                }),
            }
        }
    ]
}))

export interface HorizontalScreenProps {
    chapters: Chapter[]
    infinityChapter: boolean
    onPageChanged: (chapterIdx: number, pageNumber: number) => void
    onLoadNextChapter: (chapter: Chapter) => void | Promise<void>
    onChapterFinished: (chapter: Chapter) => void
}

export default function HorizontalScreen({
    chapters,
    infinityChapter,
    onPageChanged,
    onLoadNextChapter,
    onChapterFinished
}: HorizontalScreenProps) {
    const dispatch = useAppDispatch()
    const currentChapterIndex = useAppSelector(selectCurrentChapterIndex)
    const currentPageNumber = useAppSelector(selectCurrentPageNumber)
    const readerInitialized = useAppSelector(selectInitialized)
    const endReached = useAppSelector(selectEndOfChapterReached)
    const { navOpen, overlayOpen, open, close, toggle } = useNavigationController()
    const pages = usePageController({ chapters, currentChapterIndex, currentPageNumber, endReached, infinityChapter })
    const autoplay = useAutoplayController()
    const { autoScrollSpeed } = useAppSelector(selectReadingSettings)
    // AUTOPLAY-005. Остановка на паузу при открытии навигации
    const running = readerInitialized && Boolean(pages.currentChapter?.pages?.length) &&
        autoplay.enabled && !autoplay.paused && !navOpen && !overlayOpen
    const canTurnAutomatically = running && pages.hasNextPage
    const { request: requestWake, release: releaseWake } = useWakeController()
    useEffect(() => {
        if (running) requestWake()
        else releaseWake()
    }, [running, requestWake, releaseWake])
    const { schedule, cancel } = useTimerController(() => handleTurn("next"))

    useLayoutEffect(() => {
        if (canTurnAutomatically) schedule(AUTO_SCROLL_PAGE_INTERVAL_MS / autoScrollSpeed)
        return cancel
    }, [canTurnAutomatically, pages.slideIndex, autoScrollSpeed, schedule, cancel])

    function handleTurn(direction: "next" | "prev") {
        const destination = direction === "next" ? pages.getNextPage() : pages.getPrevPage()
        if (!destination) return

        const { chapter, chapterIdx, pageIdx, endReached: atEnd } = destination
        if (chapterIdx !== currentChapterIndex || pageIdx !== currentPageNumber) {
            onPageChanged(chapterIdx, pageIdx)
        }
        dispatch(setEndOfChapterReached(atEnd))

        if (atEnd) {
            if (direction === "next") onChapterFinished(chapter)
            // AUTOPLAY-002. Прогрузка следующей главы
            if (infinityChapter && chapter.next_chapter_id != null) {
                Promise.resolve(onLoadNextChapter(chapter)).catch(() => {
                    autoplay.stop()
                    open()
                })
                if (!autoplay.enabled) open()
            } else {
                // AUTOPLAY-004. Конец главы
                autoplay.stop()
                open()
            }
        } else if (endReached) {
            close()
        }
    }

    const { playgroundRef, swipeableRef, pointerHandlers } = useSwipeController({
        slideIndex: pages.slideIndex,
        hasPrevPage: pages.hasPrevPage,
        hasNextPage: pages.hasNextPage,
        onTurn: handleTurn,
        onClick: toggle,
        // AUTOPLAY-001. Пауза прокрутки
        onInteractionStart: () => {
            cancel()
            autoplay.pause()
        },
        onInteractionEnd: autoplay.resume
    })

    const offsetEnabled = useAppSelector(selectOffsetEnabled)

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
            <HorizontalReaderContainer
                {...pointerHandlers}
                ref={playgroundRef}
                id="offset-container"
                offsetEnabled={offsetEnabled}
            >
                <Box 
                    sx={{
                        display: "flex",
                        flexDirection: "row",

                        height: "100%",

                        transitionProperty: "transform",
                        transitionDuration: "0ms",
                        transitionTimingFunction: "ease-out",
                        transitionDelay: "0ms"
                    }}
                    ref={swipeableRef}
                >
                    {chapters.map((chapter) => (
                        <Box key={`reader_chapter_${chapter.id}`}
                            sx={{
                                display: "flex",
                                flexDirection: "row",

                                flexShrink: 0,
                            }}
                        >
                            {chapter.pages!.map((page, ind) => (
                                <PageContainer
                                    chapterId={chapter.id}
                                    key={`reader_chapter_${chapter.id}_page_${ind}`}
                                >
                                    <StyledReaderPage chapterId={chapter.id} page={page} />
                                </PageContainer>
                            ))}
                            <PageContainer chapterId={chapter.id}>
                                <ChapterFooter chapter={chapter}/>
                            </PageContainer>
                        </Box>
                    ))}
                </Box>
            </HorizontalReaderContainer>
        </>
    )
}
