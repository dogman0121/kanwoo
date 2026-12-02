"use client"

import { useCallback, useEffect, useRef, useState, useTransition } from "react"
import { useAppDispatch } from "@/lib/state/hooks"
import { ReaderMode } from "@/features/types/reader-mode"
import Reader, { ReaderEventsType, InitilizedEvent, ChapterLoadedEvent, type ReaderChapter } from "../lib/reader"
import PageLoader from "../lib/page-loader"
import ReadingSessionController from "../lib/session-controller"
import type { ReaderVariantHandlers } from "../interfaces/reader"
import type { LoadNextChapterEvent, ChapterReadingFinishedEvent, ProgressChangedEvent } from "../interfaces/reader"
import { addChapter, initReader, setCurrentChapterIndex, setCurrentPageNumber, setReadingProcent } from "../states/reader/slice"
import useReadingMode from "./useReadingMode"

import { setEndOfChapterReached, stopAutoScroll } from "../states/ui/slice"

export default function useReader(initChapter: ReaderChapter, mode: ReaderMode) {
    const dispatch = useAppDispatch()
    const [reader, setReader] = useState<Reader | null>(null)
    const readingMode = useReadingMode(reader)

    const activeReader = useRef<Reader | null>(null)
    const pendingReader = useRef<Reader | null>(null)
    const [initializing, startTransition] = useTransition()
    const [initializationFailed, setInitializationFailed] = useState(false)

    const initialize = useCallback((chapter: ReaderChapter | number) => {
        if (pendingReader.current) return

        const candidate = new Reader({
            pageLoader: new PageLoader({
                preloadBeforeSize: 1,
                preloadAfterSize: 2,
                maxRetries: 3
            }),
            sessionController: new ReadingSessionController({})
        })
        pendingReader.current = candidate
        setInitializationFailed(false)

        const onInitialized = ({ value: { chapter, progress } }: InitilizedEvent) => {
            activeReader.current?.destroy()
            activeReader.current = candidate
            pendingReader.current = null
            dispatch(stopAutoScroll())
            dispatch(setEndOfChapterReached(false))
            dispatch(initReader({
                chapter,
                pageNumber: progress?.data.page || 0,
                procent: progress?.data.procent || 0
            }))

            // После инициализации ставим активный ридер
            setReader(candidate)
        }

        const onChapterLoaded = ({ value: chapter }: ChapterLoadedEvent) => {
            dispatch(addChapter(chapter))
        }

        candidate.addEventListener(ReaderEventsType.INITIALIZED, onInitialized)
        candidate.addEventListener(ReaderEventsType.CHAPTER_LOADED, onChapterLoaded)

        startTransition(async () => {
            try {
                if (typeof chapter === "number") {
                    await candidate.initializeWithChapterID({ chapterID: chapter, mode })
                } else {
                    await candidate.initializeWithChapter({ chapter, mode })
                }
            } catch {
                if (pendingReader.current !== candidate) return

                candidate.destroy()
                pendingReader.current = null
                setInitializationFailed(true)
            }
        })
    }, [dispatch, mode, startTransition])

    useEffect(() => {
        setReader(null)
        initialize(initChapter)

        return () => {
            pendingReader.current?.destroy()
            activeReader.current?.destroy()
            pendingReader.current = null
            activeReader.current = null
        }
    }, [initChapter, initialize])

    const onProgressChanged = useCallback(({ value }: ProgressChangedEvent) => {
        const { chapter, chapterIdx, pageNumber, procent } = value

        dispatch(setCurrentChapterIndex(chapterIdx))
        dispatch(setCurrentPageNumber(pageNumber))
        dispatch(setReadingProcent(procent))
        reader?.setPage(chapter.id, pageNumber, procent)
    }, [dispatch, reader])

    const onChapterReadingFinished = useCallback(({ value: { chapter } }: ChapterReadingFinishedEvent) => {
        reader?.setPage(chapter.id, chapter.pages!.length - 1, 100, true)
    }, [reader])

    const onLoadNextChapter = useCallback(({ value: { chapter } }: LoadNextChapterEvent) => {
        if (chapter.next_chapter_id) {
            reader?.loadChapter(chapter.next_chapter_id)
        }
    }, [reader])

    const variantHandlers: ReaderVariantHandlers = {
        onProgressChanged,
        onChapterReadingFinished,
        onLoadNextChapter
    }

    return { reader, readingMode, variantHandlers, initialize, initializing, initializationFailed }
}
