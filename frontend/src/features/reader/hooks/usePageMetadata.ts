"use client"

import { useAppSelector } from "@/lib/state/hooks"
import { selectCurrentChapter } from "../states/reader/selectors"
import { useEffect } from "react"
import { routes, toHref } from "@/constants/routes/main.routes"

export default function usePageMetadata({
    enabled = true,
    pathDisabled = false,
    metadataDisabled = false
}: {
    enabled?: boolean,
    pathDisabled?: boolean
    metadataDisabled?: boolean
}) {
    const currChapter = useAppSelector(selectCurrentChapter)

    useEffect(() => {
        if (!enabled || !currChapter)
            return

        const chapterPath = toHref(routes.chapters.item, { id: currChapter.id.toString() }).split("?")[0]
        if (!pathDisabled && window.location.pathname !== chapterPath)
            window.history.replaceState(window.history.state, "", chapterPath + window.location.search)

        if (!metadataDisabled)
            document.title = `Глава ${currChapter.chapter} ${currChapter.name || "Нет названия"} | Kanwoo`
    }, [currChapter, enabled, pathDisabled, metadataDisabled])
}