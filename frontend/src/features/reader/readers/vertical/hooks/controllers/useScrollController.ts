"use client"

import { AUTO_SCROLL_PIXELS_PER_SECOND } from "@/constants/reader"
import { Chapter } from "@/types/chapter"
import Page from "@/types/chapter/page"
import { sortedLastIndexBy, throttle } from "lodash"
import { useCallback, useEffect, useLayoutEffect, useRef } from "react"
import useWindowWidth from "@/features/reader/hooks/useWindowWidth"

const calculatePagesOffsets = (pages: Page[], windowWidth: number) => {
    const offsets: offset[] = [];

    for (let page of pages) {
        const height = page.height * (windowWidth / page.width)

        if (offsets.length == 0) {
            offsets.push({
                top: 0,
                bottom: height
            })
        } else {
            offsets.push({
                top: offsets[offsets.length -1].bottom,
                bottom: offsets[offsets.length-1].bottom + height
            })
        }
    }

    return offsets
}

const findOffset = (offsets: offset[], currentScroll: number) => {
    if (!offsets.length) return -1
    return Math.max(0, sortedLastIndexBy(offsets, { top: currentScroll, bottom: currentScroll }, "top") - 1)
}

const calculateChapter = (chapters: Chapter[], chaptersOffsets: offset[], scrollY: number) => {
    const resultIdx = findOffset(chaptersOffsets, scrollY)

    return { 
        chapter: chapters[resultIdx], 
        offset: chaptersOffsets[resultIdx], 
        idx: resultIdx 
    }
}

const calculatePage = (pageOffsets: offset[], pages: Page[], scrollY: number) => {
    const offsetIdx = findOffset(pageOffsets, scrollY)

    return { 
        page: pages[offsetIdx], 
        offset: pageOffsets[offsetIdx], 
        idx: offsetIdx 
    }    
}

const calculateChapterReadingProcent = (chaptersOffset: offset, scrollY: number) => {
    return Math.max(0, Math.min(1, (scrollY - chaptersOffset.top) / (chaptersOffset.bottom - chaptersOffset.top)))
}

export type offset = {
    top: number,
    bottom: number
}

type ChapterLayout = {
    pages: Page[],
    pageWidth: number,
    element: HTMLElement,
    boxWidth: number,
    boxHeight: number,
    offset: offset
}

export default function useScrollController({
    chapters,
    readerInitialized,
    readingProcent,
    automaticScroll = false,
    automaticScrollSpeed = 1,
    onAutomaticScrollEnd,
    onProgressChanged,
    onChapterEnd,
    onNearDocumentEnd,
    onTopReached,
    onTopLeaved,
    onBottomReached,
    onBottomLeaved,
    onClick,
    onScroll
}: {
    chapters: Chapter[],
    readerInitialized: boolean,
    readingProcent: number,
    automaticScroll?: boolean,
    automaticScrollSpeed?: number,
    onAutomaticScrollEnd?: () => void,
    onProgressChanged?: (chapterIdx: number, pageNumber: number, procent: number) => void,
    onChapterEnd?: (chapter: Chapter) => void,
    onNearDocumentEnd?: (chapter: Chapter) => void,
    onTopReached?: () => void,
    onTopLeaved?: () => void,
    onBottomReached?: () => void
    onBottomLeaved?: () => void,
    onClick?: () => void,
    onScroll?: (automatic: boolean) => void,
}) {
    const scrollHandlerIsRunningRef = useRef(false)
    const lastAutomaticY = useRef<number | null>(null)

    const playgroundRef = useRef<HTMLElement | null>(null)
    const chaptersElRefs = useRef(new Map<number, HTMLElement>())


    const chaptersOffsetsRef = useRef<{top: number, bottom: number}[]>([])
    const pagesOffsetsRef = useRef(new Map<number, {top: number, bottom: number}[]>());
    const chapterLayoutsRef = useRef(new Map<number, ChapterLayout>())
    const chapterOrderRef = useRef<number[]>([])
    const layoutWidthRef = useRef(0)

    const progressInitialized = useRef(false)
    const restoredScrollY = useRef<number | null>(null)

    const topReachedRef = useRef(true)
    const bottomReachedRef = useRef(false)
    const finishedChapters = useRef(new Set<number>())
    const nearEndChapterRef = useRef<number | undefined>(undefined)

    const { width } = useWindowWidth()

    const handlePage = useCallback((
        chapters: Chapter[], 
        chaptersOffsets: offset[], 
        pagesOffsets: Map<number, offset[]>, 
        scrollY: number
    ) => {
        if (!chaptersOffsets.length) return
        const { 
            chapter, 
            offset: chapterOffset, 
            idx: chapterIdx
        } = calculateChapter(chapters, chaptersOffsets, scrollY)

        if (!chapter.pages)
            throw new Error("Can't get chapter pages")

        const pageOffsets = pagesOffsets.get(chapter.id)
        if (!pageOffsets?.length) return
        const {  
            page,
            idx: pageIdx 
        } = calculatePage(pageOffsets, chapter.pages, scrollY - chapterOffset.top)


        onProgressChanged?.(chapterIdx, pageIdx, calculateChapterReadingProcent(chapterOffset, scrollY))
    }, [onProgressChanged])

    const handleNav = (scrollY: number) => {      
        const windowHeight = window.innerHeight

        const topReached = scrollY <= 0
        const endReached = scrollY + windowHeight >= document.documentElement.scrollHeight

        if (topReached && topReachedRef.current == false) {
            onTopReached?.()
        } else if (!topReached && topReachedRef.current == true) {
            onTopLeaved?.()
        }
        topReachedRef.current = topReached

        if (endReached && bottomReachedRef.current == false) {
            onBottomReached?.()
        } else if (!endReached && bottomReachedRef.current == true) {
            onBottomLeaved?.()
        }
        bottomReachedRef.current = endReached
    }

    const handleEnd = (scrollY: number) => {
        const LOAD_NEXT_CHAPTER_OFFSET = 500
        const nearEnd = scrollY + window.innerHeight >= document.documentElement.scrollHeight - LOAD_NEXT_CHAPTER_OFFSET
        const chapter = nearEnd ? chapters[chapters.length - 1] : undefined
        const entered = chapter && chapter.id !== nearEndChapterRef.current
        nearEndChapterRef.current = chapter?.id
        if (entered) onNearDocumentEnd?.(chapter)
    }

    const processScroll = (scrollY: number) => {
        const restored = scrollY === restoredScrollY.current
        if (!restored) {
            restoredScrollY.current = null
            const viewportBottom = scrollY + window.innerHeight
            const offsets = chaptersOffsetsRef.current
            const chapterIndex = offsets.length ? findOffset(offsets, scrollY) : -1
            for (const index of [chapterIndex - 1, chapterIndex]) {
                const chapter = chapters[index]
                const offset = offsets[index]
                if (chapter && offset && viewportBottom >= offset.bottom && !finishedChapters.current.has(chapter.id)) {
                    finishedChapters.current.add(chapter.id)
                    onChapterEnd?.(chapter)
                }
            }
        }

        handlePage(chapters, chaptersOffsetsRef.current, pagesOffsetsRef.current, scrollY)
        handleNav(scrollY)
        // PROGRESS-001: The restore scroll must not trigger infinite reading.
        if (!restored) handleEnd(scrollY)
    }

    const scrollCallbacks = useRef({ onScroll, processScroll, onAutomaticScrollEnd })
    useLayoutEffect(() => {
        scrollCallbacks.current = { onScroll, processScroll, onAutomaticScrollEnd }
    })

    useLayoutEffect(() => {
        if (!automaticScroll) return
        let previousTime: number | undefined
        let pendingDistance = 0

        const tick = (time: number) => {
            const remaining = document.documentElement.scrollHeight - window.scrollY - window.innerHeight
            if (remaining <= 1) {
                scrollCallbacks.current.onAutomaticScrollEnd?.()
                return
            }

            const elapsed = Math.min(time - (previousTime ?? time), 50)
            pendingDistance += elapsed * AUTO_SCROLL_PIXELS_PER_SECOND * automaticScrollSpeed / 1000
            previousTime = time
            const distance = Math.min(Math.floor(pendingDistance), remaining)
            
            if (distance >= 1) {
                window.scrollBy({ top: distance, behavior: "instant" })
                lastAutomaticY.current = window.scrollY
                pendingDistance -= distance
            }

            frame = window.requestAnimationFrame(tick)
        }
        let frame = window.requestAnimationFrame(tick)
        return () => window.cancelAnimationFrame(frame)
    }, [automaticScroll, automaticScrollSpeed, chapters.length])


    useLayoutEffect(() => {
        const layouts = chapterLayoutsRef.current
        const chapterIds = new Set(chapters.map(chapter => chapter.id))
        for (const id of layouts.keys()) {
            if (!chapterIds.has(id)) {
                layouts.delete(id)
                pagesOffsetsRef.current.delete(id)
            }
        }
        if (!chapters.length) {
            chaptersOffsetsRef.current = []
            chapterOrderRef.current = []
            return
        }
        if (!width) return

        const orderChangedFrom = chapters.findIndex((chapter, index) => chapterOrderRef.current[index] !== chapter.id)
        const measureFrom = layoutWidthRef.current !== width ? 0
            : orderChangedFrom < 0 ? chapters.length : orderChangedFrom

        const updateOffsets = (changedIds: Set<number>, measureFrom: number) => {
            if (chapters.some(chapter => !chaptersElRefs.current.has(chapter.id) || !chapter.pages?.length)) return
            const chaptersOffsets: offset[] = []
            const scrollY = window.scrollY
            let shift = 0

            for (let index = 0; index < chapters.length; index++) {
                const chapter = chapters[index]
                const pages = chapter.pages!
                const element = chaptersElRefs.current.get(chapter.id)!
                const cached = layouts.get(chapter.id)

                if (!cached || cached.pages !== pages || cached.element !== element ||
                    index >= measureFrom || changedIds.has(chapter.id)) {
                    const rect = element.getBoundingClientRect()
                    const top = scrollY + rect.top
                    const pageWidth = element.clientWidth ? Math.min(width, element.clientWidth) : width
                    let pageOffsets = pagesOffsetsRef.current.get(chapter.id)
                    if (!pageOffsets || cached?.pages !== pages || cached.pageWidth !== pageWidth) {
                        pageOffsets = calculatePagesOffsets(pages, pageWidth)
                        pagesOffsetsRef.current.set(chapter.id, pageOffsets)
                    }
                    const height = pageOffsets[pageOffsets.length - 1].bottom
                    // A footer changes following chapter positions, but not their page geometry.
                    shift = cached ? top - cached.offset.top + rect.height - cached.boxHeight : 0
                    const layout = {
                        pages, pageWidth, element, boxWidth: rect.width, boxHeight: rect.height,
                        offset: { top, bottom: top + height }
                    }
                    layouts.set(chapter.id, layout)
                    chaptersOffsets.push(layout.offset)
                } else {
                    if (shift !== 0) {
                        cached.offset = {
                            top: cached.offset.top + shift,
                            bottom: cached.offset.bottom + shift
                        }
                    }
                    chaptersOffsets.push(cached.offset)
                }
            }

            chaptersOffsetsRef.current = chaptersOffsets
            chapterOrderRef.current = chapters.map(chapter => chapter.id)
            layoutWidthRef.current = width
        }

        updateOffsets(new Set(), measureFrom)
        if (typeof ResizeObserver === "undefined") return

        const chapterIdsByElement = new Map<HTMLElement, number>()
        const observer = new ResizeObserver(entries => {
            const changedIds = new Set<number>()
            for (const entry of entries) {
                const id = chapterIdsByElement.get(entry.target as HTMLElement)
                if (id === undefined) continue
                const cached = layouts.get(id)
                if (!cached || entry.contentRect.width !== cached.boxWidth || entry.contentRect.height !== cached.boxHeight) {
                    changedIds.add(id)
                }
            }
            if (changedIds.size) updateOffsets(changedIds, chapters.length)
        })
        for (const chapter of chapters) {
            const element = chaptersElRefs.current.get(chapter.id)
            if (element) {
                chapterIdsByElement.set(element, chapter.id)
                observer.observe(element)
            }
        }
        return () => observer.disconnect()
    }, [chapters, readerInitialized, width])


    // Восстановление прогресса при заходе
    useLayoutEffect(() => {
        const firstChapter = chaptersOffsetsRef.current[0]
        if (!readerInitialized || progressInitialized.current || !firstChapter) 
            return

        progressInitialized.current = true
        const { top, bottom } = firstChapter
        const savedPosition = top + (bottom - top) * readingProcent
        
        const lastPagePosition = Math.max(
            top, 
            bottom - document.documentElement.clientHeight
        )

        window.scrollTo(0, Math.min(savedPosition, lastPagePosition))
        restoredScrollY.current = window.scrollY

    }, [chapters, readerInitialized, readingProcent, width])

    // CLICK HANDLERS
    useEffect(() => {
        const playground = playgroundRef.current
        if (!playground || !onClick) return

        const handleClick = (event: MouseEvent) => {
            if (event.target instanceof Element && event.target.closest("[data-reader-ignore-gestures]")) return
            onClick()
        }

        playground.addEventListener("click", handleClick)
        return () => {
            playground.removeEventListener("click", handleClick)
        }
    }, [onClick])

    /// SCROLL HANDLERS
    useEffect(() => {
        let frame: number | undefined
        const handleScroll = throttle(() => {
            if (!progressInitialized.current || scrollHandlerIsRunningRef.current) return

            scrollHandlerIsRunningRef.current = true
            frame = window.requestAnimationFrame(() => {
                try {
                    scrollCallbacks.current.processScroll(window.scrollY)
                } catch (e: unknown) {
                    if (e instanceof Error) console.error("ScrollController error:", e.message)
                } finally {
                    scrollHandlerIsRunningRef.current = false
                }
            })
        }, 150, { trailing: true })

        if (!readerInitialized) return

        const emitScroll = () => {
            if (progressInitialized.current) {
                const automatic = window.scrollY === lastAutomaticY.current
                if (!automatic) lastAutomaticY.current = null
                scrollCallbacks.current.onScroll?.(automatic)
            }
            handleScroll()
        }
        window.addEventListener("scroll", emitScroll, { passive: true })

        return () => {
            window.removeEventListener("scroll", emitScroll)
            handleScroll.cancel()
            if (frame !== undefined) 
                window.cancelAnimationFrame(frame)
            scrollHandlerIsRunningRef.current = false
        }
    }, [readerInitialized])

    return {
        playgroundRef,
        chaptersRef: chaptersElRefs
    }
}
