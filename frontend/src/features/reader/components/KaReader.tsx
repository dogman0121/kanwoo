"use client"

import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { ReadingModeEnum } from "@/features/translations/entities/reading-mode.enum"
import { ReaderMode } from "@/features/types/reader-mode"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { useCallback, useEffect } from "react"
import Alert from "@mui/material/Alert"
import type { ReaderChapter } from "../lib/reader"
import pageLoaderContext from "../contexts/pageLoaderContext"
import useOffsetEnabled from "../hooks/useOffsetEnabled"
import useToggleAutoScrollOnSpace from "../hooks/useToggleAutoScrollOnSpace"
import usePageMetadata from "../hooks/usePageMetadata"
import useReader from "../hooks/useReader"
import useReaderNavigation from "../hooks/useReaderNavigation"
import useReadingSettings from "../hooks/useReadingSettings"
import HorizontalReader from "../readers/horizontal/Reader"
import VerticalReader from "../readers/vertical/Reader"
import { closeChaptersPanel, DrawersEnum, selectAutoScrollEnabled, selectAutoScrollRunning, selectEndOfChapterReached, selectNavOpen, selectOpenedDrawer, selectReadingSettingsOpen, setCommentsPanelOpen, startAutoScroll, stopAutoScroll, toggleChaptersPanelOpen } from "../states/ui/slice"
import { selectCurrentChapterBlock } from "../states/reader/selectors"
import { selectReadingSettings } from "../states/reading-settings/selectors"
import NavigationButtons from "./NavigationButtons"
import { ReaderHeader } from "./ReaderHeader"
import ReaderChaptersPanel from "./ReaderChaptersPanel"
import ReaderCommentsPanel from "./comments/ReaderCommentsPanel"
import { Entity } from "@/lib/types/Entity.type"
import { Chapter } from "@/features/chapter/types/chapter.type"
import { ChapterContext } from "@/features/chapter/types"

export default function KaReader({
    initChapter,
    disablePath = false
}: {
    initChapter: Entity<Chapter, ChapterContext>,
    disablePath?: boolean
}) {
    const dispatch = useAppDispatch()
    const { offsetEnabled } = useOffsetEnabled()
    const navOpen = useAppSelector(selectNavOpen)
    const endReached = useAppSelector(selectEndOfChapterReached)
    const authProfile = useAppSelector(selectAuthProfile)
    const currentChapter = useAppSelector(selectCurrentChapterBlock)
    const openedDrawer = useAppSelector(selectOpenedDrawer)
    const readingSettingsOpen = useAppSelector(selectReadingSettingsOpen)
    const { autoScrollSpeed, infinityChapter, pageNumbers } = useAppSelector(selectReadingSettings)
    const autoScrollEnabled = useAppSelector(selectAutoScrollEnabled)
    const autoScrollRunning = useAppSelector(selectAutoScrollRunning)


    const handleAutoScrollEnd = useCallback(() => { dispatch(stopAutoScroll()) }, [dispatch])

    const { settingsLoaded } = useReadingSettings()
    const { reader, readingMode, variantHandlers, initialize, initializing, initializationFailed } = useReader(
        initChapter,
        authProfile ? ReaderMode.AUTHORIZED : ReaderMode.ANONYMUS
    )
    usePageMetadata({ enabled: !!reader, pathDisabled: disablePath, metadataDisabled: disablePath })
    const { onSelectChapter, ...navigation } = useReaderNavigation(
        currentChapter?.data.prev_chapter_id,
        currentChapter?.data.next_chapter_id,
        initialize,
        initializing
    )

    useEffect(() => {
        return handleAutoScrollEnd
    }, [initChapter, handleAutoScrollEnd])

    const autoScrollAvailable = !!reader && !!readingMode && openedDrawer === null &&
        !(readingMode === ReadingModeEnum.HORIZONTAL && endReached)
    useToggleAutoScrollOnSpace(settingsLoaded && autoScrollAvailable && !readingSettingsOpen)

    if (!settingsLoaded) return null

    const ReaderVariant = (
        readingMode === ReadingModeEnum.HORIZONTAL ? 
        HorizontalReader : 
        VerticalReader
    )

    return (
        <pageLoaderContext.Provider value={{ pageLoader: reader?.getPageLoader() }}>
            <ReaderHeader offsetEnabled={offsetEnabled} />
            {initializationFailed && <Alert severity="error">?? ??????? ????????? ?????</Alert>}
            {readingMode && (
                <ReaderVariant
                    key={reader?.currChapterID}
                    {...variantHandlers}
                    autoScrollEnabled={autoScrollEnabled}
                    autoScrollRunning={autoScrollRunning && !!reader}
                    autoScrollSpeed={autoScrollSpeed}
                    onAutoScrollEnd={handleAutoScrollEnd}
                    infinityChapter={infinityChapter}
                    pageNumbers={pageNumbers}
                />
            )}
            <NavigationButtons
                {...navigation}
                open={navOpen || endReached}
                autoScrollEnabled={autoScrollEnabled}
                autoScrollAvailable={autoScrollAvailable}
                onToggleAutoScroll={() => dispatch(autoScrollEnabled ? stopAutoScroll() : startAutoScroll())}
                onToggleChapters={() => dispatch(toggleChaptersPanelOpen())}
            />
            <ReaderChaptersPanel
                open={openedDrawer === DrawersEnum.Chapters}
                translationId={currentChapter?.context?.translation.id}
                currentChapterId={currentChapter?.data.id}
                onClose={() => dispatch(closeChaptersPanel())}
                onSelectChapter={(chapterId) => {
                    if (chapterId === currentChapter?.data.id) {
                        dispatch(closeChaptersPanel())
                        return
                    }

                    handleAutoScrollEnd()
                    onSelectChapter(chapterId)
                }}
            />
            <ReaderCommentsPanel
                chapterId={currentChapter?.data.id}
                open={openedDrawer === DrawersEnum.Comments}
                onClose={() => dispatch(setCommentsPanelOpen(false))}
            />
        </pageLoaderContext.Provider>
    )
}
