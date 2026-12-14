"use client"

import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { ReadingModeEnum } from "@/features/translations/entities/reading-mode.enum"
import { ReaderMode } from "@/features/types/reader-mode"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { useCallback, useEffect } from "react"
import Alert from "@mui/material/Alert"
import pageLoaderContext from "../contexts/pageLoaderContext"
import useOffsetEnabled from "../hooks/useOffsetEnabled"
import useToggleAutoScrollOnSpace from "../hooks/useToggleAutoScrollOnSpace"
import usePageMetadata from "../hooks/usePageMetadata"
import useReader from "../hooks/useReader"
import useAutoplayController from "../hooks/controllers/useAutoplayController"
import useNavigationController from "../hooks/controllers/useNavigationController"
import useReaderSnackbarController from "../hooks/controllers/useReaderSnackbarController"
import useReaderNavigation from "../hooks/useReaderNavigation"
import useReadingSettings from "../hooks/useReadingSettings"
import HorizontalReader from "../readers/horizontal/Reader"
import VerticalReader from "../readers/vertical/Reader"
import { closeChaptersPanel, closeCommentsPanel, DrawersEnum, selectEndOfChapterReached, selectOpenedDrawer, selectReadingSettingsOpen, toggleChaptersPanelOpen } from "../states/ui/slice"
import { selectCurrentChapterBlock } from "../states/reader/selectors"
import { selectReadingSettings } from "../states/reading-settings/selectors"
import NavigationButtons from "./NavigationButtons"
import ReaderSnackbar from "./ReaderSnackbar"
import { ReaderHeader } from "./ReaderHeader"
import ReaderChaptersPanel from "./ReaderChaptersPanel"
import ReaderCommentsPanel from "./comments/ReaderCommentsPanel"
import { Entity } from "@/lib/types/Entity.type"
import { ChapterInfo } from "@/features/chapter/types/chapter.type"
import { ChapterContext } from "@/features/chapter/types"

export default function KaReader({
    initChapter,
    disablePath = false
}: {
    initChapter: Entity<ChapterInfo, ChapterContext>,
    disablePath?: boolean
}) {
    const dispatch = useAppDispatch()
    const { offsetEnabled } = useOffsetEnabled()
    const { navOpen, open, close } = useNavigationController()
    const endReached = useAppSelector(selectEndOfChapterReached)
    const authProfile = useAppSelector(selectAuthProfile)
    const currentChapter = useAppSelector(selectCurrentChapterBlock)
    const openedDrawer = useAppSelector(selectOpenedDrawer)
    const readingSettingsOpen = useAppSelector(selectReadingSettingsOpen)
    const { infinityChapter, pageNumbers } = useAppSelector(selectReadingSettings)
    const { 
        enabled: autoScrollEnabled, 
        start: startAutoplay, 
        stop: stopAutoplay 
    } = useAutoplayController()

    const { show: showSnackbar, close: closeSnackbar } = useReaderSnackbarController()

    const { settingsLoaded } = useReadingSettings()
    const { 
        reader, 
        readingMode, 
        variantHandlers, 
        initialize, 
        initializing, 
        initializationFailed 
    } = useReader(
        initChapter,
        authProfile ? ReaderMode.AUTHORIZED : ReaderMode.ANONYMUS
    )
    
    usePageMetadata({ enabled: !!reader, pathDisabled: disablePath, metadataDisabled: disablePath })
    
    const { onSelectChapter, ...navigation } = useReaderNavigation(
        currentChapter?.data.prev_chapter_id,
        currentChapter?.data.next_chapter_id,
        chapterId => {
            stopAutoplay()
            initialize(chapterId)
        },
        initializing
    )

    useEffect(() => {
        return () => {
            stopAutoplay()
            closeSnackbar()
        }
    }, [initChapter, stopAutoplay, closeSnackbar])

    const autoScrollAvailable = !!reader && !!readingMode && openedDrawer === null &&
        !readingSettingsOpen && !(readingMode === ReadingModeEnum.HORIZONTAL && endReached && !autoScrollEnabled)

    const handleToggleAutoplay = useCallback(() => {
        if (autoScrollEnabled) {
            stopAutoplay()
            closeSnackbar()
            open()
        } else {
            // AUTOPLAY-006. Скрытие навигации при включении автопрокрутки
            close()
            startAutoplay()
            showSnackbar("Автопрокрутка включена. Чтобы поставить её на паузу, нажмите на экран.")
        }
    }, [autoScrollEnabled, close, closeSnackbar, open, showSnackbar, startAutoplay, stopAutoplay])

    useToggleAutoScrollOnSpace(settingsLoaded && autoScrollAvailable, handleToggleAutoplay)

    if (!settingsLoaded) return null

    const ReaderVariant = (
        readingMode === ReadingModeEnum.HORIZONTAL ? 
        HorizontalReader : 
        VerticalReader
    )

    return (
        <pageLoaderContext.Provider value={{ pageLoader: reader?.getPageLoader() }}>
            <ReaderHeader offsetEnabled={offsetEnabled} />
            <ReaderSnackbar />
            {initializationFailed && <Alert severity="error">?? ??????? ????????? ?????</Alert>}
            {readingMode && (
                <ReaderVariant
                    key={reader?.currChapterID}
                    {...variantHandlers}
                    infinityChapter={infinityChapter}
                    pageNumbers={pageNumbers}
                />
            )}
            <NavigationButtons
                {...navigation}
                open={navOpen || (endReached && !autoScrollEnabled)}
                autoScrollEnabled={autoScrollEnabled}
                autoScrollAvailable={autoScrollAvailable}
                onToggleAutoScroll={handleToggleAutoplay}
                onToggleChapters={() => dispatch(toggleChaptersPanelOpen())}
            />
            <ReaderChaptersPanel
                open={openedDrawer === DrawersEnum.Chapters}
                translationId={currentChapter?.context?.translation.id}
                onClose={() => dispatch(closeChaptersPanel())}
                onSelectChapter={(chapterId) => {
                    if (chapterId === currentChapter?.data.id) {
                        dispatch(closeChaptersPanel())
                        return
                    }

                    stopAutoplay()
                    onSelectChapter(chapterId)
                }}
            />
            <ReaderCommentsPanel
                chapterId={currentChapter?.data.id}
                open={openedDrawer === DrawersEnum.Comments}
                onClose={() => dispatch(closeCommentsPanel())}
            />
        </pageLoaderContext.Provider>
    )
}
