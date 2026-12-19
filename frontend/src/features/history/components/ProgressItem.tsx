"use client"

import DateListItem from "@/components/date-list/DateListItem"
import { routes, toHref } from "@/constants/routes/main.routes"
import Poster from "@/features/manga/components/ui/Poster"
import { selectHistoryDeleting, selectIsProgressSelected, setProgressSelected } from "@/features/progress/states/auth-profile-history-page/slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { ReadingProgress, ReadingProgressContext } from "@/types/reading-progress"
import { Checkbox, Typography } from "@mui/material"

export default function ProgressItem({ progress, progressContext }: {
    progress: ReadingProgress,
    progressContext: ReadingProgressContext
}) {
    const dispatch = useAppDispatch()
    const selected = useAppSelector(state => selectIsProgressSelected(state, progress.id))
    const deleting = useAppSelector(selectHistoryDeleting)
    const label = `${progressContext.manga.name}, глава ${progressContext.chapter.chapter}`

    return (
        <DateListItem
            href={toHref(routes.chapters.item, { id: String(progressContext.chapter.id) })}
            startAdornment={
                <Poster 
                    src={
                        progressContext.manga.poster?.medium
                    } 
                    width={64} 
                />
            }
            endAdornment={
                <Checkbox
                    checked={selected}
                    disabled={deleting}
                    slotProps={{ input: { "aria-label": `Выбрать: ${label}` } }}
                    onChange={(_event, checked) => dispatch(setProgressSelected({ progressID: progress.id, selected: checked }))}
                />
            }
        >
            <Typography sx={{ fontWeight: 600, overflowWrap: "anywhere" }}>{progressContext.manga.name}</Typography>
            <Typography variant="caption">Глава {progressContext.chapter.chapter}</Typography>
        </DateListItem>
    )
}
