"use client"

import { selectDeviceType } from "@/features/global/states/app/slice"
import { useAppSelector } from "@/lib/state/hooks"
import { Snackbar, snackbarClasses, Box, Paper, Slide, useTheme, type SlideProps } from "@mui/material"
import ErrorIcon from '@mui/icons-material/Error';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';

function SlideUp(props: SlideProps) {
    return <Slide {...props} direction="up" />
}

export default function AppSnackbar({ 
        open, 
        onClose,
        variant,
        message
    }: 
    {
        open: boolean, 
        onClose: () => void,
        message: string,
        variant: "success" | "error"
    }){
    const isMobile = useAppSelector(selectDeviceType) === "mobile"
    const theme = useTheme()

    return (
        <Snackbar 
            open={open} 
            autoHideDuration={3000} 
            onClose={onClose} 
            anchorOrigin={{vertical: "bottom", horizontal: "center"}}
            slots={isMobile ? { transition: SlideUp } : undefined}
            sx={isMobile ? {
                [`&.${snackbarClasses.anchorOriginBottomCenter}`]: {
                    bottom: "var(--app-snackbar-bottom, 8px)",
                },
                "body:has([data-mobile-bottom-navigation]) &": {
                    zIndex: theme.zIndex.appBar - 1,
                },
            } : undefined}
        >
            <Paper
                sx={{
                    p: "15px",
                    display: "flex",
                    flexDirection: "row",
                    columnGap: "10px",

                    borderRadius: "10px",

                    boxShadow: 1
                }}
            >
                {variant === "error" && (
                    <ErrorIcon  color="error"/>
                )}
                {variant === "success" && (
                    <CheckCircleIcon  color="success"/>
                )}                
                <Box>
                    { message }
                </Box>
            </Paper>
        </Snackbar>
    )
}
