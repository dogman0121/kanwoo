"use client"

import { Box, IconButton, IconButtonProps, SvgIcon, useTheme } from "@mui/material";
import ArrowBackIosRounded from "@mui/icons-material/ArrowBackIosRounded"
import ArrowForwardIosRounded from "@mui/icons-material/ArrowForwardIosRounded"
import useHorizontalCenter from "../hooks/useHorizontalCenter";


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
}

export default function NavigationButtons({
    open = true,
    hasPreviousChapter,
    hasNextChapter,
    onPreviousChapter,
    onNextChapter,
    onToggleComments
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
                    gap: 4,
                    transition: theme.transitions.create('margin', {
                        easing: theme.transitions.easing.easeOut,
                        duration: theme.transitions.duration.enteringScreen,
                    }),

                    display: "flex",
                }}
            >
                <NavigationButton
                    disabled={!hasPreviousChapter}
                    onClick={onPreviousChapter}
                >
                    <ArrowBackIosRounded />
                </NavigationButton>
                <NavigationButton
                    onClick={onToggleComments}
                >
                    <SvgIcon>
                        <svg width="800px" height="800px" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                        <path d="M21.0039 12C21.0039 16.9706 16.9745 21 12.0039 21C9.9675 21 3.00463 21 3.00463 21C3.00463 21 4.56382 17.2561 3.93982 16.0008C3.34076 14.7956 3.00391 13.4372 3.00391 12C3.00391 7.02944 7.03334 3 12.0039 3C16.9745 3 21.0039 7.02944 21.0039 12Z" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                    </SvgIcon>
                </NavigationButton>
                <NavigationButton
                    disabled={!hasNextChapter}
                    onClick={onNextChapter}
                >
                    <ArrowForwardIosRounded />
                </NavigationButton>
            </Box>
        </>
    )
}