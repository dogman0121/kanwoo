"use client"

import { Box, BoxProps, styled, useTheme } from "@mui/material"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import ReaderPage, { ReaderPageProps } from "../../../components/ReaderPage"
import useSwipeController from "@/features/reader/readers/horizontal/hooks/controllers/useSwipeController"
import ChapterFooter from "./ChapterFooter"
import OffsetContainer from "@/features/reader/components/ui/OffsetContainer"
import { selectEndOfChapterReached, selectOffsetEnabled, setEndOfChapterReached } from "@/features/reader/states/ui/slice"
import type { ReaderAutoScrollProps } from "@/features/reader/interfaces/reader"
import useNavigationController from "@/features/reader/hooks/controllers/useNavigationController"
import { useCallback } from "react"
import { selectCurrentChapterIndex, selectCurrentPageNumber, selectInitialized } from "@/features/reader/states/reader/selectors"
import type { Chapter } from "@/types/chapter"

function PageContainer({sx, ...props}: BoxProps){
    return (
        <Box
            sx={{
                width: "var(--page-width)",
                minHeight: "100%",

                position: "relative",

                flexShrink: 0,
                flexGrow: 0,
                // Цвет заднего фона
                backgroundColor: "#FFFFFF",
                ...sx
            }}
            {...props} 
        />
    )
}

const StyledReaderPage = ({sx, ...props}: ReaderPageProps) => {
    return (
        <ReaderPage 
            sx={{
                margin: "0 auto",
                display: "block",

                maxWidth: "100%",
                maxHeight: "100%",

                position: "absolute",
                left: "50%",
                top: "50%",

                transform: "translate(-50%, -50%)",
                
                ...sx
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

export interface HorizontalScreenProps extends ReaderAutoScrollProps {
    chapters: Chapter[]
    infinityChapter: boolean
    onPageChanged: (chapterIdx: number, pageNumber: number) => void
    onLoadNextChapter: (chapter: Chapter) => void
    onChapterFinished: (chapter: Chapter) => void
}

export default function HorizontalScreen({
    chapters,
    infinityChapter,
    autoScrollRunning,
    autoScrollSpeed,
    onAutoScrollEnd,
    onPageChanged,
    onLoadNextChapter,
    onChapterFinished
}: HorizontalScreenProps) {
    const dispatch = useAppDispatch()
    const currentChapterIndex = useAppSelector(selectCurrentChapterIndex)
    const currentPageNumber = useAppSelector(selectCurrentPageNumber)
    const readerInitialized = useAppSelector(selectInitialized)
    const endReached = useAppSelector(selectEndOfChapterReached)
    const { open, close, toggle } = useNavigationController()

    const handleChapterEndEntered = useCallback(() => {
        dispatch(setEndOfChapterReached(true))
        onAutoScrollEnd()
        open()
    }, [open, dispatch, onAutoScrollEnd])
    const handleChapterEndLeaved = useCallback(() => {
        dispatch(setEndOfChapterReached(false))
        close()
    }, [close, dispatch])

    const {
        playgroundRef,
        swipeableRef
    } = useSwipeController({
        chapters,
        currentChapterIndex,
        currentPageNumber,
        readerInitialized,
        endReached,
        autoScrollRunning,
        autoScrollSpeed,
        onAutoScrollEnd,
        disableInfinityChapter: !infinityChapter,
        onPageChanged,
        onLoadNextChapter,
        onClick: toggle,
        onChapterEndEntered: handleChapterEndEntered,
        onChapterEndLeaved: handleChapterEndLeaved,
        onChapterFinished
    })


    const offsetEnabled = useAppSelector(selectOffsetEnabled)

    return (
        <Box
            onPointerCancel = {(e) => {
            }}
        >
            <HorizontalReaderContainer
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
                                    key={`reader_chapter_${chapter.id}_page_${ind}`}
                                >
                                    <StyledReaderPage page={page} />
                                </PageContainer>
                            ))}
                            <PageContainer>
                                <ChapterFooter chapter={chapter}/>
                            </PageContainer>
                        </Box>
                    ))}
                </Box>
            </HorizontalReaderContainer>
        </Box>
    )
}
