"use client"

import WrappedText from "@/components/WrapperTypography"
import type { TranslationShort } from "@/features/translations/types/translation.type"
import SwapVertRoundedIcon from "@mui/icons-material/SwapVertRounded"
import { Avatar, Box, Button, Dialog, DialogContent, DialogTitle, Divider, IconButton, ListItemButton, Paper, ToggleButton, ToggleButtonGroup, Tooltip, Typography } from "@mui/material"
import Link from "next/link"
import { useState, type ReactNode } from "react"
import type { Chapter, ChapterShort } from "../types/chapter.type"
import NotificationsRoundedIcon from "@mui/icons-material/NotificationsRounded"
import InfoOutlineRoundedIcon from '@mui/icons-material/InfoOutlineRounded';
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';
import { routes, toHref } from "@/constants/routes/main.routes"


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

                // Если надо убрать скролл
                // scrollbarWidth: "none",

                // "& .MuiToggleButton-root": {
                //     flexShrink: 0,
                //     columnGap: 2,
                //     textAlign: "left",
                //     px: 2,
                //     py: 1,
                //     border: 0,
                //     borderTopLeftRadius: 0,
                //     borderTopRightRadius: 0,
                //     borderBottomLeftRadius: 0,
                //     borderBottomRightRadius: 0,
                //     borderRadius: 1,
                //     textTransform: "none"
                // }
            }}
        >
            {children}
        </ToggleButtonGroup>
    )
}

export function TranslationTab({
    translation,
    panelId,
    onInfo
}: {
    translation: TranslationShort
    panelId: string,
    onInfo?: () => void
}) {
    const [infoDialogOpen, setInfoDialogOpen] = useState(false)

    const handleOpenInfo = () => {
        setInfoDialogOpen(true)
        onInfo?.()
    }


    return (
        <>
            <Box
                sx={{
                    display: "flex",
                    flexDirection: "row"
                }}
            >
                <ToggleButton value={translation.id} aria-controls={panelId}
                    sx={{
                        py: 1,
                        px: 1.5,
                        borderTopLeftRadius: "12px",
                        borderTopRightRadius: 0,
                        borderBottomLeftRadius: "12px",
                        borderBottomRightRadius: 0,

                        "&.MuiToggleButtonGroup-lastButton, &.MuiToggleButtonGroup-middleButton": {
                            borderTopLeftRadius: "12px",
                            borderBottomLeftRadius: "12px",
                            borderLeft: "1px solid",
                            borderColor: "divider"
                        }
                    }}
                >
                    <Avatar src={translation.owner.avatar} />
                        <Box
                            sx={{
                                display: "flex",
                                flexDirection: "column",
                                ml: 2,
                                textAlign: "left"
                            }}
                        >
                            <WrappedText
                                lines={1}
                            >{translation.owner.name}</WrappedText>
                            <Typography 
                                color="textSecondary"
                                variant="caption"
                                sx={{
                                    lineHeight: 1.4,
                                    textWrap: "nowrap"
                                }}
                            >Кол-во глав: {translation.chapters_count}</Typography>
                        </Box>
                </ToggleButton>
                <Divider />
                <Tooltip title="Информация о переводе">
                    <ToggleButton value={translation.id} onChange={handleOpenInfo}
                        sx={{
                            p: 1,
                            width: "auto",
                            borderLeft: "none",
                            borderTopLeftRadius: 0,
                            borderTopRightRadius: "12px",
                            borderBottomLeftRadius: 0,
                            borderBottomRightRadius: "12px",

                            "&.MuiToggleButtonGroup-firstButton, &.MuiToggleButtonGroup-middleButton": {
                                borderBottomRightRadius: "12px",
                                borderTopRightRadius: "12px",
                            }
                        }}    
                    >
                        <InfoOutlineRoundedIcon />
                    </ToggleButton>
                </Tooltip>
            </Box>
            <Dialog
                open={infoDialogOpen}
                onClose={() => setInfoDialogOpen(false)}
            >
                <DialogTitle>
                    Информация о переводе
                </DialogTitle>
                <DialogContent>
                    <Button
                        color="primary"
                        variant="contained"
                        LinkComponent={Link}
                        href={toHref(routes.profiles.item, {slug: translation.owner.slug})}
                    >
                        К переводчику
                    </Button>

                    <Box
                        sx={{
                            display: "flex",
                            flexDirection: "row",
                            alignItems: "center"
                        }}
                    >
                        <Typography>Количество глав:</Typography>
                        <Typography color="textSecondary" sx={{ml: 2}}>{translation.chapters_count}</Typography>
                    </Box>
                    <Box
                        sx={{
                            display: "flex",
                            flexDirection: "row",
                            alignItems: "center"
                        }}
                    >
                        <Typography>Дата создания:</Typography>
                        <Typography color="textSecondary" sx={{ml: 2}}>{new Date(translation.created_at).toLocaleDateString()}</Typography>
                    </Box>
                </DialogContent>
                <IconButton
                    onClick={() => setInfoDialogOpen(false)}
                    sx={{
                        position: "absolute",
                        right: "10px",
                        top: "10px"
                    }}
                >
                    <CloseRoundedIcon />
                </IconButton>
            </Dialog>
        </>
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
        <Box sx={{ mt: 2, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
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
