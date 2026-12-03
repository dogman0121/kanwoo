"use client"

import WrappedText from "@/components/WrapperTypography"
import type { TranslationShort } from "@/features/translations/types/translation.type"
import SwapVertRoundedIcon from "@mui/icons-material/SwapVertRounded"
import { Avatar, Box, Button, IconButton, ListItemButton, Paper, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@mui/material"
import type { SxProps, Theme } from "@mui/material/styles"
import Link from "next/link"
import type { ReactNode } from "react"
import type { Chapter, ChapterShort } from "../types/chapter.type"
import NotificationsRoundedIcon from "@mui/icons-material/NotificationsRounded"


const chapterRowStyles: SxProps<Theme> = [
    { bgcolor: "#e7e7e7", borderRadius: "12px", py: 2, pl: 4, pr: 2, textAlign: "left" },
    theme => theme.applyStyles("dark", { bgcolor: "#2d2d2d" })
]

export function TranslationTabs({
    currTranslationID,
    onChange,
    children
}: {
    currTranslationID: number
    onChange: (translationID: number) => void
    children: ReactNode
}) {
    return (
        <ToggleButtonGroup
            aria-label="Переводы"
            exclusive
            value={currTranslationID}
            onChange={(_, value: number | null) => {
                if (value !== null) onChange(value)
            }}
            sx={{
                bgcolor: "transparent",
                maxWidth: "100%",
                overflowX: "auto",
                columnGap: 2,
                p: 0,
                borderRadius: 0,
                "& .MuiToggleButton-root": {
                    flexShrink: 0,
                    columnGap: 2,
                    textAlign: "left",
                    px: 2,
                    py: 1,
                    border: 0,
                    borderTopLeftRadius: 0,
                    borderTopRightRadius: 0,
                    borderBottomLeftRadius: 0,
                    botderBottomRightRadius: 0,
                    borderRadius: 1,
                    textTransform: "none"
                }
            }}
        >
            {children}
        </ToggleButtonGroup>
    )
}

export function TranslationTab({
    translation,
    panelId
}: {
    translation: TranslationShort
    panelId: string
}) {
    return (
        <ToggleButton size="small" value={translation.id} aria-controls={panelId}>
            <Avatar src={translation.owner.avatar} />
            <Box>
                <Typography>{translation.owner.name}</Typography>
                <Typography variant="caption">Кол-во глав: {translation.chapters_count}</Typography>
            </Box>
        </ToggleButton>
    )
}

export function ChaptersTabPanel({
    currTranslationID,
    translationID,
    id,
    children
}: {
    currTranslationID: number
    translationID: number
    id: string
    children: ReactNode
}) {
    const active = currTranslationID === translationID

    return (
        <Box id={id} hidden={!active}>
            {active && children}
        </Box>
    )
}

export function ChaptersList({
    chapters,
    reverse = false,
    onChoose
}: {
    chapters: ChapterShort[],
    reverse?: boolean
    onChoose?: (chapterId: number) => void
}) {
    if (chapters.length === 0) {
        return <Typography color="textSecondary" sx={{ my: 5, textAlign: "center" }}>Нет глав</Typography>
    }

    const displayedChapters = reverse ? [...chapters].reverse() : chapters

    return (
        <Box sx={{ py: 2, display: "flex", flexDirection: "column", gap: 1 }}>
            {displayedChapters.map(chapter => (
                <Box
                    component={ListItemButton}
                    onClick={() => onChoose?.(chapter.id)}
                    key={`chapters_list_chapter${chapter.id}`}
                    sx={[
                        {
                            bgcolor: "#e7e7e7",
                            borderRadius: "12px",
                            boxShadow: "none",
                            py: 1,
                            pl: 4,
                            pr: 2,

                            display: "flex",
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between"
                        },
                        (theme) => theme.applyStyles("dark", {
                            backgroundColor: "#2d2d2d"
                        })
                    ]}
                >
                    <Typography sx={{ whiteSpace: "nowrap", minWidth: 48, fontWeight: 600, fontSize: 20, fontStyle: "italic" }}>
                        {chapter.chapter}{chapter.extra_number ? `.${chapter.extra_number}` : ""}
                    </Typography>
                    <WrappedText lines={1} variant="caption" color="textSecondary" sx={{ flex: 1, minWidth: 0 }}>
                        {chapter.name || "Без названия"}
                    </WrappedText>
                    {chapter.created_at && (
                        <Typography variant="caption" color="textSecondary" sx={{ ml: 1, whiteSpace: "nowrap" }}>
                            {new Date(chapter.created_at).toLocaleDateString()}
                        </Typography>
                    )}
                </Box>
            ))}
        </Box>
    )
}

export function ChaptersListHeader({
    onReverse,
    onSubscribe,
    isSubscribed
}: {
    isSubscribed: boolean,
    onReverse: () => void,
    onSubscribe: () => void
}) {
    return (
        <Box sx={{ mt: 1, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Typography>Список глав</Typography>
            <Box sx={{ display: "flex", gap: 1, alignItems: "center" }}>
                <Button
                    variant="contained"
                    color="inherit"
                    size="small"
                    endIcon={<NotificationsRoundedIcon />}
                    onClick={onSubscribe}
                >
                    Уведомления {isSubscribed ? "вкл" : "выкл"}
                </Button>
                <Tooltip title="Сортировать">
                    <IconButton size="small" aria-label="Сортировать" onClick={onReverse}>
                        <SwapVertRoundedIcon />
                    </IconButton>
                </Tooltip>
            </Box>
        </Box>
    )
}
