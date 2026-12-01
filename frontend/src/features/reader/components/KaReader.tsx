"use client"

import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { ReadingModeEnum } from "@/features/translations/entities/reading-mode.enum"
import { ReaderMode } from "@/features/types/reader-mode"
import { useAppSelector } from "@/lib/state/hooks"
import pageLoaderContext from "../contexts/pageLoaderContext"
import useOffsetEnabled from "../hooks/useOffsetEnabled"
import usePageMetadata from "../hooks/usePageMetadata"
import useReader from "../hooks/useReader"
import useReaderNavigation from "../hooks/useReaderNavigation"
import useReadingSettings from "../hooks/useReadingSettings"
import HorizontalReader from "../readers/horizontal/Reader"
import VerticalReader from "../readers/vertical/Reader"
import { selectEndOfChapterReached, selectNavOpen } from "../states/reader.slice"
import { selectCurrentChapter } from "../states/reader/selectors"
import NavigationButtons from "./NavigationButtons"
import { ReaderHeader } from "./ReaderHeader"
import ReaderCommentsPanel from "./comments/ReaderCommentsPanel"

export default function KaReader({
    initChapterID,
    disablePath = false
}: {
    initChapterID: number,
    disablePath?: boolean
}) {
    const { offsetEnabled } = useOffsetEnabled()
    const navOpen = useAppSelector(selectNavOpen)
    const endReached = useAppSelector(selectEndOfChapterReached)
    const authProfile = useAppSelector(selectAuthProfile)
    const currentChapter = useAppSelector(selectCurrentChapter)

    usePageMetadata({ pathDisabled: disablePath, metadataDisabled: disablePath })
    const { settingsLoaded } = useReadingSettings()
    const navigation = useReaderNavigation(currentChapter?.prev_chapter_id, currentChapter?.next_chapter_id)
    const { reader, readingMode, variantHandlers } = useReader(
        initChapterID,
        authProfile ? ReaderMode.AUTHORIZED : ReaderMode.ANONYMUS
    )

    if (!settingsLoaded) return null

    const ReaderVariant = readingMode === ReadingModeEnum.HORIZONTAL ? HorizontalReader : VerticalReader

    return (
        <pageLoaderContext.Provider value={{ pageLoader: reader?.getPageLoader() }}>
            <ReaderHeader offsetEnabled={offsetEnabled} />
            {readingMode && <ReaderVariant {...variantHandlers} />}
            <NavigationButtons open={navOpen || endReached} {...navigation} />
            <ReaderCommentsPanel />
        </pageLoaderContext.Provider>
    )
}
