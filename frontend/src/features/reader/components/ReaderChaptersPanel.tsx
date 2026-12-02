"use client"

import BottomPanel, { BottomPanelBody, BottomPanelHeader } from "@/components/BottomPanel"
import { COMMENTS_DRAWER_WIDTH } from "@/constants/chapter-page"
import { selectDeviceType } from "@/features/global/states/app/slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import type { ChapterShort } from "@/types/chapter"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import { Button, CircularProgress, Drawer, IconButton, List, ListItemButton, ListItemText, Typography } from "@mui/material"
import { useEffect, useState } from "react"
import { fetchTranslationChapters } from "../states/fetchTranslationChapters"

interface ReaderChaptersPanelProps {
    open: boolean
    translationId?: number
    currentChapterId?: number
    onClose: () => void
    onSelectChapter: (chapterId: number) => void
}

export default function ReaderChaptersPanel({
    open,
    translationId,
    currentChapterId,
    onClose,
    onSelectChapter
}: ReaderChaptersPanelProps) {
    const dispatch = useAppDispatch()
    const deviceType = useAppSelector(selectDeviceType)
    const [attempt, setAttempt] = useState(0)
    const [result, setResult] = useState<{ translationId: number, chapters: ChapterShort[] | null }>()

    useEffect(() => {
        if (!open || translationId == null) return

        const request = dispatch(fetchTranslationChapters(translationId))
        let active = true
        void request.then(action => {
            if (!active) return

            const chapters = fetchTranslationChapters.fulfilled.match(action) ? action.payload : null
            setResult({ translationId, chapters })
        })

        return () => {
            active = false
            request.abort()
        }
    }, [attempt, dispatch, open, translationId])

    const chapters = result?.translationId === translationId ? result?.chapters : undefined
    const inner = (
        <>
            <BottomPanelHeader sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                Список глав
                <IconButton aria-label="Закрыть список глав" onClick={onClose}>
                    <CloseRoundedIcon />
                </IconButton>
            </BottomPanelHeader>
            <BottomPanelBody sx={{ overflowY: "auto", flex: 1 }}>
                {chapters === undefined && translationId != null && <CircularProgress size={24} aria-label="Загрузка глав" />}
                {chapters === null && (
                    <>
                        <Typography role="alert">Не удалось загрузить главы</Typography>
                        <Button onClick={() => {
                            setResult(undefined)
                            setAttempt(value => value + 1)
                        }}>Повторить</Button>
                    </>
                )}
                {chapters?.length === 0 && <Typography>Глав пока нет</Typography>}
                {chapters && (
                    <List disablePadding>
                        {chapters.map(chapter => (
                            <ListItemButton
                                key={chapter.id}
                                selected={chapter.id === currentChapterId}
                                aria-current={chapter.id === currentChapterId ? "true" : undefined}
                                onClick={() => onSelectChapter(chapter.id)}
                            >
                                <ListItemText
                                    primary={`Глава ${chapter.chapter}${chapter.extra_number ? `.${chapter.extra_number}` : ""}`}
                                    secondary={chapter.name}
                                />
                            </ListItemButton>
                        ))}
                    </List>
                )}
            </BottomPanelBody>
        </>
    )

    return deviceType === "mobile" ? (
        <BottomPanel open={open} onClose={onClose} sx={{ height: "65%", overflow: "hidden" }}>
            {inner}
        </BottomPanel>
    ) : (
        <Drawer
            open={open}
            variant="persistent"
            anchor="right"
            onClose={onClose}
            slotProps={{ paper: { elevation: 1, sx: { width: COMMENTS_DRAWER_WIDTH } } }}
        >
            {inner}
        </Drawer>
    )
}
