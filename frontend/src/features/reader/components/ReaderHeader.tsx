"use client"

import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import MuiToolbar, { ToolbarProps as MuiToolbarProps } from "@mui/material/Toolbar"
import { AppBar, Box, IconButton, Skeleton, styled, Typography } from "@mui/material"
import WestRoundedIcon from "@mui/icons-material/WestRounded"
import TuneRoundedIcon from "@mui/icons-material/TuneRounded"
import { useEffect } from "react"
import { useRouter } from "next/navigation"
import { MAX_CHAPTER_WIDTH } from "@/constants/reader"
import { COMMENTS_DRAWER_WIDTH } from "@/constants/chapter-page"
import WrappedText from "@/components/WrapperTypography"
import ReadingSettings from "./reading-settings/ReadingSettings"
import type { ReadingModeEnum } from "@/features/translations/entities/reading-mode.enum"
import { selectEndOfChapterReached, selectNavOpen, selectReadingSettingsOpen, setReadingSettingsOpen } from "../states/ui/slice"
import { selectCurrentChapter } from "../states/reader/selectors"
import { routes, toHref } from "@/constants/routes/main.routes"

interface ToolBarProps extends MuiToolbarProps {
  offsetEnabled?: boolean;
}


const Toolbar = styled(MuiToolbar, {
  shouldForwardProp: (prop) => prop !== 'offsetEnabled',
})<ToolBarProps>(({ theme }) => ({
    elevation: 0,
    transition: theme.transitions.create('margin-right', {
        easing: theme.transitions.easing.sharp,
        duration: theme.transitions.duration.leavingScreen,
    }),
    variants: [
        {
            props: ({ offsetEnabled }) => offsetEnabled,
            style: {
                transition: theme.transitions.create('margin-right', {
                    easing: theme.transitions.easing.easeOut,
                    duration: theme.transitions.duration.enteringScreen,
                }),
                marginRight: COMMENTS_DRAWER_WIDTH,
            },
        },
    ],
}));

export function ReaderHeader({
    readingMode,
    offsetEnabled
}: {
    readingMode: ReadingModeEnum | null
    offsetEnabled?: boolean
}) {
    const dispatch = useAppDispatch()
    const settingsOpen = useAppSelector(selectReadingSettingsOpen)

    useEffect(() => {
        return () => { dispatch(setReadingSettingsOpen(false)) }
    }, [dispatch])

    const navOpen = useAppSelector(selectNavOpen)
    const endReached = useAppSelector(selectEndOfChapterReached)

    const currentChapter = useAppSelector(selectCurrentChapter)

    const router = useRouter()

    const open = navOpen || endReached

    return (
        <>
            <AppBar
                position="fixed"

                sx={{
                    opacity: open ? 1 : 0,
                    visibility: open ? "visible" : "hidden",

                    transition: (theme) => theme.transitions.create(['opacity', 'visibility'], {
                        easing: theme.transitions.easing.sharp,
                        duration: theme.transitions.duration.short, // или жестко '0.3s'
                    }),
                }}
            >
                <Toolbar
                    offsetEnabled={offsetEnabled}
                    variant="dense"
                    sx={{
                        height: "50px"
                    }}
                >
                    <Box
                        sx={{
                            maxWidth: MAX_CHAPTER_WIDTH,
                            width: "100%",

                            mx: "auto",

                            display: "flex",
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: "5px"
                        }}
                    >
                        <IconButton
                            disableRipple
                            onClick={() => {
                                if (window.history.length > 1)
                                    return router.back()
                                return router.push(toHref(routes.index))
                            }}
                        >
                            <WestRoundedIcon />
                        </IconButton>
                        {currentChapter ?
                            <WrappedText 
                                variant="h1"
                                lines={1}
                                sx={{
                                    textTransform: "uppercase",
                                    lineHeight: "1.5"
                                }}
                            >
                                Глава {currentChapter.chapter}. {currentChapter.name}
                            </WrappedText>
                            :
                            <Typography 
                                variant="h1"
                                sx={{
                                    textTransform: "uppercase",
                                    lineHeight: "1.5"
                                }}
                            >
                                <Skeleton 
                                    width={100}
                                />
                            </Typography>
                        }
                        <IconButton
                            disableRipple
                            onClick={() => dispatch(setReadingSettingsOpen(true))}
                        >
                            <TuneRoundedIcon />
                        </IconButton>
                    </Box>
                </Toolbar>
            </AppBar>
            <ReadingSettings
                readingMode={readingMode}
                open={settingsOpen}
                onClose={() => dispatch(setReadingSettingsOpen(false))}
            />
        </>
    )
}
