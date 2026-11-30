"use client"

import { useCallback, useEffect, useState } from "react"
import Reader, { ReaderEventsType } from "../lib/reader"
import PageLoader, { PageLoaderProps } from "../lib/page-loader"
import ReadingSessionController, { ReadingSessionControllerProps } from "../lib/session-controller"
import { useAppDispatch } from "@/lib/state/hooks"
import { LoadNextChapterEvent, ChapterReadingFinishedEvent, ProcentChangedEvent, ProgressChangedEvent } from "../interfaces/reader"


export default function useReader({
    pageLoaderProps,
    sessionControllerProps
}: {
    pageLoaderProps: PageLoaderProps,
    sessionControllerProps: ReadingSessionControllerProps
}) {
    const dispatch = useAppDispatch()

    const [reader, setReader] = useState<Reader | null>(null)

    const handleProgressChanged = useCallback((event: ProgressChangedEvent) => {
        console.log("page_changed")
        if (!reader)
            return

        const {value: {chapter, pageNumber, procent}} = event

        reader.setPage(chapter.id, pageNumber, procent)
    }, [reader])

    const handleReadingChapterFinished = useCallback((event: ChapterReadingFinishedEvent) => {
        console.log("reading_finished")
        if (!reader)
            return

        const {value: {chapter}} = event

        reader.setPage(chapter.id, chapter.pages!.length-1, 100, true)

    }, [reader])

    const handleLoadNextChapter = useCallback((event: LoadNextChapterEvent) => {
        console.log("next_chapter")
        if (!reader)
            return

        const {value: {chapter}} = event

        if (chapter.next_chapter_id)
            reader.loadChapter(chapter.next_chapter_id)
    }, [dispatch, reader])

    useEffect(() => {
        if (!reader) {
            const pageLoader = new PageLoader(pageLoaderProps)
            const sessionController = new ReadingSessionController(sessionControllerProps)

            const reader = new Reader({
                pageLoader: pageLoader,
                sessionController: sessionController
            })

            setReader(reader)
        }

        return () => {
            reader?.destroy()
        }
    }, [])

    return {
        reader,
        handleProgressChanged,
        handleReadingChapterFinished,
        handleLoadNextChapter,
    }
}