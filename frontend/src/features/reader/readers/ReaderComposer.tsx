import { COMMENTS_DRAWER_WIDTH } from "@/constants/chapter-page";
import { Box, useTheme } from "@mui/material";
import React from "react";
import useOffsetEnabled from "../hooks/useOffsetEnabled";
import { useAppSelector } from "@/lib/state/hooks";
import { selectEndOfChapterReached, selectNavOpen } from "../states/ui/slice";
import { selectCurrentChapterBackgroundColor } from "../states/reader/selectors";

export interface ReaderComposerProps {
    progressBar?: React.ReactElement
    progressBarDisabled: boolean
    screen?: React.ReactElement
}

function ProgressBarWrapper({
    children,
    offsetEnabled
}: {
    children: React.ReactElement,
    offsetEnabled: boolean
}) {
    const theme = useTheme()

    const navOpen = useAppSelector(selectNavOpen)
    const endReached = useAppSelector(selectEndOfChapterReached)

    return (
        <Box
            className="mui-fixed"
            sx={{
                position: "fixed",
                top: "15%",
                left: offsetEnabled ? `calc((100% - ${COMMENTS_DRAWER_WIDTH}px)/2)` : "50%",
                transform: "translate(-50%)",

                zIndex: 5,

                display: (navOpen && !endReached) ? undefined : "none",
                transition: theme.transitions.create(["left"], {
                    easing: theme.transitions.easing.sharp,
                    duration: theme.transitions.duration.leavingScreen,
                }),
            }}
        >
            {children}
        </Box>
    )
}

export default function ReaderComposer({
    progressBar,
    progressBarDisabled,
    screen
}: ReaderComposerProps) {
    const { offsetEnabled } = useOffsetEnabled()
    const backgroundColor = useAppSelector(selectCurrentChapterBackgroundColor)

    return (
        <Box sx={{ bgcolor: backgroundColor, minHeight: "100dvh" }}>
            {!progressBarDisabled && progressBar && (
                <ProgressBarWrapper
                    offsetEnabled={offsetEnabled}
                >
                    {progressBar}
                </ProgressBarWrapper>
            )}
            {screen}
        </Box>
    )
}
