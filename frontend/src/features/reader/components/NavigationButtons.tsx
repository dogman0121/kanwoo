"use client"

import { Box, IconButton, IconButtonProps, useTheme } from "@mui/material";
import CommentsIcon from "@/components/icons/CommentsIcon"
import ArrowBackIosRounded from "@mui/icons-material/ArrowBackIosRounded"
import ArrowForwardIosRounded from "@mui/icons-material/ArrowForwardIosRounded"
import useHorizontalCenter from "../hooks/useHorizontalCenter";
import MenuRoundedIcon from '@mui/icons-material/MenuRounded';
import PlayArrowRoundedIcon from '@mui/icons-material/PlayArrowRounded';
import PauseRoundedIcon from '@mui/icons-material/PauseRounded';


export function NavigationButtonsShadow() {
    return (
        <Box
            sx={{
                minHeight: "50px",
                boxSizing: "content-box",
                pt: 2,
                pb: 5,
            }}
        >

        </Box>
    )
}

function NavigationButton({sx, ...props}: IconButtonProps) {
    return (
        <IconButton
            disableRipple
            sx={{
                bgcolor: "#000000",
                width: "40px",
                height: "40px",
                p: "25px",

                "&.Mui-disabled": {
                    bgcolor: "#000000"
                },
                boxShadow: "0 1px 3px rgba(255, 255, 255, 0.3)",
                ...sx
            }}
            {...props}
        />
    )
}

export interface NavigationButtonsProps {
    open?: boolean
    hasPreviousChapter: boolean
    hasNextChapter: boolean
    onPreviousChapter: () => void
    onNextChapter: () => void
    onToggleComments: () => void
    onToggleChapters: () => void
    onToggleAutoScroll: () => void
    autoScrollEnabled: boolean
    autoScrollAvailable: boolean
}

export default function NavigationButtons({
    open = true,
    hasPreviousChapter,
    hasNextChapter,
    onPreviousChapter,
    onNextChapter,
    onToggleComments,
    onToggleChapters,
    onToggleAutoScroll,
    autoScrollEnabled,
    autoScrollAvailable
}: NavigationButtonsProps) {
    const theme = useTheme()
    const leftStyle = useHorizontalCenter()

    return (
        <>
            <Box
                className="mui-fixed"
                sx={{
                    position: "fixed",
                    bottom: "25px",
                    left: leftStyle,
                    transform: "translateX(-50%)",
                    zIndex: 5,

                    opacity: open ? 1 : 0,
                    visibility: open ? "visible" : "hidden",
                
                    flexDirection: "row",
                    gap: { xs: 2, sm: 4 },
                    transition: theme.transitions.create('margin', {
                        easing: theme.transitions.easing.easeOut,
                        duration: theme.transitions.duration.enteringScreen,
                    }),

                    display: "flex",
                }}
            >
                <NavigationButton
                    aria-label="Предыдущая глава"
                    disabled={!hasPreviousChapter}
                    onClick={onPreviousChapter}
                >
                    <ArrowBackIosRounded />
                </NavigationButton>
                <NavigationButton aria-label="Список глав" onClick={onToggleChapters}>
                    <MenuRoundedIcon />
                </NavigationButton>
                <NavigationButton
                    aria-label="Комментарии"
                    onClick={onToggleComments}
                >
                    <CommentsIcon sx={{ color: "#FFFFFF" }} />
                </NavigationButton>
                <NavigationButton
                    aria-label="Автопрокрутка"
                    aria-pressed={autoScrollEnabled}
                    disabled={!autoScrollAvailable}
                    onClick={onToggleAutoScroll}
                >
                    {autoScrollEnabled ? <PauseRoundedIcon /> : <PlayArrowRoundedIcon />}
                </NavigationButton>
                <NavigationButton
                    aria-label="Следующая глава"
                    disabled={!hasNextChapter}
                    onClick={onNextChapter}
                >
                    <ArrowForwardIosRounded />
                </NavigationButton>
            </Box>
        </>
    )
}
