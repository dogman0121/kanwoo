"use client"

import { AUTO_SCROLL_PAGE_INTERVAL_MS } from "@/constants/reader"
import { useCallback, useEffect, useRef } from "react"
import useSwitchPage from "./useSwitchPage"
import { SwipeAnimation } from "../../animations/swipeAnimation"
import useScreenWidth from "../../../../hooks/useScreenWidth"
import { useTheme } from "@mui/material"
import { Chapter } from "@/features/chapter/types/chapter.type"
import type { ReaderAutoScrollProps } from "@/features/reader/interfaces/reader"

export default function useSwipeController({
    chapters,
    currentChapterIndex,
    currentPageNumber,
    readerInitialized,
    endReached,
    autoScrollRunning,
    autoScrollSpeed,
    onAutoScrollEnd,
    onPageChanged,
    onLoadNextChapter,
    onClick,
    onChapterFinished,
    onChapterEndEntered,
    onChapterEndLeaved,
    disableInfinityChapter = false
}: ReaderAutoScrollProps & {
    chapters: Chapter[],
    currentChapterIndex: number,
    currentPageNumber: number,
    readerInitialized: boolean,
    endReached: boolean,
    disableInfinityChapter: boolean,
    onPageChanged?: (chapterIdx: number, pageNumber: number) => void,
    onClick?: () => void,
    onLoadNextChapter?: (chapter: Chapter) => void,
    onChapterEndEntered?: () => void,
    onChapterEndLeaved?: () => void,
    onChapterFinished?: (chapter: Chapter) => void
}) {
    const theme = useTheme()


    // Const refs
    const playgroundRef = useRef<HTMLElement | null>(null)
    const swipeableRef = useRef<HTMLElement | null>(null)
    const animationRef = useRef(new SwipeAnimation())
    
    // Editable refs
    const moveLockRef = useRef(true)
    const animationMutexRef = useRef(false)
    const clickLockRef = useRef(true)
    const progressInitialized = useRef(false)
    const endReachedRef = useRef(false)

    const {width} = useScreenWidth(playgroundRef)

    const {
        getNextPage,
        getPrevPage,
        hasPrevPage,
        hasNextPage
    } = useSwitchPage({
        chapters,
        currentChapterIndex,
        currentPageNumber,
        endReached,
        disableInfinityChapter
    })

    const resetRefs = useCallback(() => {
        moveLockRef.current = true
        animationMutexRef.current = false
        clickLockRef.current = true
        progressInitialized.current = false
    }, [])

    const releasePointer = useCallback((pointerId: number) => {
        playgroundRef.current?.releasePointerCapture(pointerId)
        playgroundRef.current?.removeEventListener("pointermove", handlePointerMoveRef.current)
    }, [])

    const handlePointerMoveRef = useRef((event: PointerEvent) => {
        if (moveLockRef.current) return
        //console.log("pointer move")

        const { translate } = animationRef.current.process(
            {x: event.clientX, y: event.clientY}
        )
        
        // Если пользователь не двигал курсор
        if (clickLockRef.current && Math.abs(translate) > 0) {
            clickLockRef.current = false
        }

        if (swipeableRef.current) {
            swipeableRef.current.style.transform = `translate3d(${translate}%, 0, 0)`
        }
    })

    const finishTranslation = useCallback((translate: number, disableTransition?: boolean) => {
        if (!swipeableRef.current) return

        if (!disableTransition) {
            swipeableRef.current.style.transitionDuration = `${theme.transitions.duration.shorter}ms`
        }

        const pages = translate / 100
        swipeableRef.current.style.transform = `translate3d(calc(${pages} * var(--page-width)), 0, 0)`

        setTimeout(() => {
            if (swipeableRef.current)
                swipeableRef.current.style.transitionDuration = "0ms"

            animationMutexRef.current = false
        }, 300)
    }, [swipeableRef.current])

    const handlePointerDown = useCallback((event: PointerEvent) => {
        if (animationMutexRef.current) return
        //console.log("pointer down")
        animationMutexRef.current = true
        moveLockRef.current = false

        animationRef.current.start({x: event.clientX, y: event.clientY})

        playgroundRef.current?.setPointerCapture(event.pointerId)
        playgroundRef.current?.addEventListener("pointermove", handlePointerMoveRef.current)
    }, [])

    const switchPage = useCallback((direction: "next" | "prev") => {
        const result = direction == "next" ? getNextPage() : getPrevPage()
        if (result) {
            const hasNextChapter = result.chapter.next_chapter_id != null

            const {chapter, chapterIdx, pageIdx, endReached} = result

            if (!disableInfinityChapter && endReached && hasNextChapter) {
                onLoadNextChapter?.(chapter)
            }

            if (endReached) {
                onChapterEndEntered?.()
            } else if (!endReached && endReachedRef.current) {
                onChapterEndLeaved?.()
            } else {
                onPageChanged?.(chapterIdx, pageIdx)
            }

            if (pageIdx == chapter.pages!.length - 1)
                onChapterFinished?.(chapter)

            endReachedRef.current = endReached

            return true
        }

        return false
    }, [getNextPage, getPrevPage, disableInfinityChapter, onPageChanged, onChapterEndEntered, onChapterEndLeaved, onChapterFinished, onLoadNextChapter])

    const advancePage = useCallback((disableTransition?: boolean) => {
        if (!switchPage("next")) return false

        const translation = animationRef.current.getTranslation() - 100
        finishTranslation(translation, disableTransition)
        animationRef.current.setTranslation(translation)
        return true
    }, [switchPage, finishTranslation])

    const advancePageRef = useRef(advancePage)
    useEffect(() => {
        advancePageRef.current = advancePage
    }, [advancePage])

    useEffect(() => {
        if (!autoScrollRunning || !readerInitialized || !chapters[currentChapterIndex]?.pages?.length) return
        if (endReached) {
            onAutoScrollEnd()
            return
        }

        const timer = window.setInterval(() => {
            if (animationMutexRef.current) return

            animationMutexRef.current = true
            if (!advancePageRef.current()) animationMutexRef.current = false
        }, AUTO_SCROLL_PAGE_INTERVAL_MS / autoScrollSpeed)

        return () => window.clearInterval(timer)
    }, [autoScrollRunning, autoScrollSpeed, chapters, currentChapterIndex, currentPageNumber, endReached, readerInitialized, onAutoScrollEnd])

    const handleClick = useCallback((event: PointerEvent) => {
        if (!playgroundRef.current) return

        const screenWidth = playgroundRef.current.clientWidth;

        const leftBorder = screenWidth * 0.33
        const rightBorder = screenWidth * 0.66

        if (event.clientX < leftBorder) {
            // console.log("click prev")
            if (switchPage("prev")) {
                const newTranslation = animationRef.current.getTranslation() + 100
                finishTranslation(newTranslation, true)
                animationRef.current.setTranslation(newTranslation)
            }
        } else if (event.clientX > rightBorder) {
            // console.log("click next")
            advancePage(true)
        } else {
            //console.log("click mid")
            onClick?.()
        }
    }, [switchPage, finishTranslation, advancePage, onClick])

    const handlePointerUp = useCallback((event: PointerEvent) => {
        moveLockRef.current = true
        if (!swipeableRef.current) return
        if (clickLockRef.current) { // Пользователь кликнул
            handleClick(event)
        } else {
            clickLockRef.current = true

            const {direction, swiped, translate} = animationRef.current.end()
            
            finishTranslation(translate)

            if (swiped) {
                switchPage(direction)
            }
        }

        releasePointer(event.pointerId)
        resetRefs()
    }, [onPageChanged, handleClick, switchPage, finishTranslation])

    const handlePointerCancel = useCallback((event: PointerEvent) => {
        finishTranslation(animationRef.current.translation)
        releasePointer(event.pointerId)
        resetRefs()
    }, [])

    useEffect(() => {
        if (readerInitialized && !progressInitialized.current) {
            const translation = currentPageNumber * -100
            animationRef.current.setTranslation(translation)
            if (swipeableRef.current)
                swipeableRef.current.style.transform =
                    `translate3d(calc(${-currentPageNumber} * var(--page-width)), 0, 0)`

            progressInitialized.current = true
        }
    }, [readerInitialized])

    useEffect(() => {
        if (swipeableRef.current) {
            let chaptersOffset = 0
            for (let i = 0; i < currentChapterIndex; i++) {
                chaptersOffset += chapters[i].pages!.length + 1
            }
            
            const offset = chaptersOffset + currentPageNumber
            swipeableRef.current.style.transform = `translate3d(calc(${-offset} * var(--page-width)), 0, 0)`
            swipeableRef.current.style.transition = theme.transitions.create("transform", {
                easing: theme.transitions.easing.easeIn,
                duration: "0ms"
            })
            animationRef.current.setTranslation(-100 * offset)
        }
    }, [swipeableRef.current])

    useEffect(() => {
        animationRef.current.setPrevSlideAvailable(hasPrevPage)
        animationRef.current.setNextSlideAvailable(hasNextPage)
    }, [hasNextPage, hasPrevPage])

    useEffect(() => {
        animationRef.current.setScreenWidth(width)
    }, [width])

    useEffect(() => {
        playgroundRef.current?.addEventListener("pointerdown", handlePointerDown)
        playgroundRef.current?.addEventListener("pointerup", handlePointerUp)
        playgroundRef.current?.addEventListener("pointercancel", handlePointerCancel)

        return () => {
            playgroundRef.current?.removeEventListener("pointerdown", handlePointerDown)
            playgroundRef.current?.removeEventListener("pointerup", handlePointerUp)
            playgroundRef.current?.removeEventListener("pointercancel", handlePointerCancel)
        }
    }, [playgroundRef.current, handlePointerUp, handlePointerDown, handlePointerCancel])

    return {
        playgroundRef: playgroundRef,
        swipeableRef: swipeableRef
    }
}
