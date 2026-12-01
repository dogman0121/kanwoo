"use client"

import { useCallback, useEffect, useState } from "react"
import { useAppDispatch } from "@/lib/state/hooks"
import { ReaderMode } from "@/features/types/reader-mode"
import Reader, { ReaderEventsType, InitilizedEvent, ChapterLoadedEvent } from "../lib/reader"
import PageLoader from "../lib/page-loader"
import ReadingSessionController from "../lib/session-controller"
import type ReaderVariantProps from "../interfaces/reader"
import type { LoadNextChapterEvent, ChapterReadingFinishedEvent, ProgressChangedEvent } from "../interfaces/reader"
import { addChapter, initReader, setCurrentChapterIndex, setCurrentPageNumber, setReadingProcent } from "../states/reader/slice"
import useReadingMode from "./useReadingMode"

export default function useReader(initChapterID: number, mode: ReaderMode) {
    const dispatch = useAppDispatch()
    const [reader, setReader] = useState<Reader | null>(null)
    const readingMode = useReadingMode(reader)

    useEffect(() => {
        setReader(null)

        const reader = new Reader({
            pageLoader: new PageLoader({
                preloadBeforeSize: 1,
                preloadAfterSize: 2,
                maxRetries: 3
            }),
            sessionController: new ReadingSessionController({})
        })

        const onInitialized = ({ value: { chapter, progress } }: InitilizedEvent) => {
            dispatch(initReader({
                chapter,
                pageNumber: progress?.data.page || 0,
                procent: progress?.data.procent || 0
            }))
            setReader(reader)
        }

        const onChapterLoaded = ({ value: chapter }: ChapterLoadedEvent) => {
            dispatch(addChapter(chapter))
        }

        reader.addEventListener(ReaderEventsType.INITIALIZED, onInitialized)
        reader.addEventListener(ReaderEventsType.CHAPTER_LOADED, onChapterLoaded)
        void reader.initialize({ chapterID: initChapterID, mode })

        return () => reader.destroy()
    }, [dispatch, initChapterID, mode])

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
            void reader?.loadChapter(chapter.next_chapter_id)
        }
    }, [reader])

    const variantHandlers: ReaderVariantProps = {
        onProgressChanged,
        onChapterReadingFinished,
        onLoadNextChapter
    }

    return { reader, readingMode, variantHandlers }
}
