"use client"

import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { useEffect } from "react"
import useReader from "../hooks/useReader"
import pageLoaderContext from "../contexts/pageLoaderContext"
import { ReaderHeader } from "./ReaderHeader"

import ReaderCommentsPanel from "./comments/ReaderCommentsPanel"
import { addChapter, initReader, setCurrentChapterIndex, setCurrentPageNumber, setReadingProcent } from "../states/reader/slice"
import { ReaderEventsType, InitilizedEvent, ChapterLoadedEvent, ReaderEvent } from "../lib/reader"
import NavigationButtons from "./NavigationButtons"
import { ReaderMode } from "@/features/types/reader-mode"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { ReadingModeEnum } from "@/features/translations/entities/reading-mode.enum"
import useReadingMode from "../hooks/useReadingMode"
import useReadingSettings from "../hooks/useReadingSettings"
import usePageMetadata from "../hooks/usePageMetadata"
import { Box } from "@mui/material"
import useOffsetEnabled from "../hooks/useOffsetEnabled"
import VerticalReader from "../readers/vertical/Reader"
import HorizontalReader from "../readers/horizontal/Reader"
import { selectEndOfChapterReached, selectNavOpen } from "../states/reader.slice"
import { Chapter } from "@/features/chapter/types/chapter.type"
import { ProgressChangedEvent } from "../interfaces/reader"

export default function KaReader({
    initChapterID,
    disablePath = false
}: {
    initChapterID: number,
    disablePath?: boolean
}) {    
    const dispatch = useAppDispatch()

    const {offsetEnabled} = useOffsetEnabled()

    const navOpen = useAppSelector(selectNavOpen)
    const endReached = useAppSelector(selectEndOfChapterReached)

    const authProfile = useAppSelector(selectAuthProfile)

    usePageMetadata({pathDisabled: disablePath, metadataDisabled: disablePath})

    const { settingsLoaded } = useReadingSettings()

    const { 
        reader, 
        handleReadingChapterFinished, 
        handleLoadNextChapter,
        handleProgressChanged
    } = useReader({
        pageLoaderProps: {
            preloadBeforeSize: 1,
            preloadAfterSize: 2,
            maxRetries: 3
        },
        sessionControllerProps: {

        }
    })

    const {readingMode, resetReadingMode} = useReadingMode(reader)


    const onInitialized = (event: InitilizedEvent) => {
        const {value: {chapter, progress}} = event

        resetReadingMode()
        
        dispatch(initReader({
            chapter: chapter,
            pageNumber: progress?.data.page || 0,
            procent: progress?.data.procent || 0
        }))
    }

    const onChapterLoaded = (event: ChapterLoadedEvent) => {
        const {value: chapter} = event
        
        dispatch(addChapter(chapter))
    }

    const onProgressChanged = (event: ProgressChangedEvent) => {
        const {value: {chapterIdx, pageNumber, procent}} = event

        dispatch(setCurrentChapterIndex(chapterIdx))
        dispatch(setCurrentPageNumber(pageNumber))
        dispatch(setReadingProcent(procent))

        handleProgressChanged(event)
    }

    useEffect(() => {
        if (reader) {
            reader.addEventListener(ReaderEventsType.INITIALIZED, onInitialized)
            reader.addEventListener(ReaderEventsType.CHAPTER_LOADED, onChapterLoaded)

            reader.initialize({
                mode: authProfile ? ReaderMode.AUTHORIZED : ReaderMode.ANONYMUS,
                chapterID: initChapterID
            })
        }

        return () => {
            reader?.destroy()
        }
    }, [reader, initChapterID])

    if (!settingsLoaded) return null

    return (
        <pageLoaderContext.Provider
            value={{
                pageLoader: reader?.getPageLoader()
            }}
        >
            <ReaderHeader offsetEnabled={offsetEnabled}/>
            { readingMode && (
                <>
                    {readingMode == ReadingModeEnum.HORIZONTAL ?
                        <HorizontalReader
                            onProgressChanged={onProgressChanged}
                            onChapterReadingFinished={handleReadingChapterFinished}
                            onLoadNextChapter={handleLoadNextChapter}
                        />
                        :
                        <VerticalReader
                            onProgressChanged={onProgressChanged}
                            onChapterReadingFinished={handleReadingChapterFinished}
                            onLoadNextChapter={handleLoadNextChapter}
                        />
                    }
                </>
            )}
            <NavigationButtons open={navOpen || endReached}/>
            <ReaderCommentsPanel />
        </pageLoaderContext.Provider>
    )
}