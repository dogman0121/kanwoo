"use client"

import { selectReadingProcent } from "@/features/reader/states/reader/selectors"
import { useAppSelector } from "@/lib/state/hooks"
import { Box, LinearProgress, Typography, useTheme } from "@mui/material"

export default function VerticalProgressBar() {
    const theme = useTheme()

    const progress = useAppSelector(selectReadingProcent)

    const procent = progress * 100

    return (
        <Box
            sx={{
                bgcolor: "rgba(0, 0, 0, 0.6)",
                pr: 2,
                pl: 3,
                py: 1,

                borderRadius: 4,

                display: "flex",
                flexDirection: "row",
                alignItems: "center"
            }}
        >
            <LinearProgress 
                variant="determinate"
                value={procent}
                sx={{
                    width: "100px",
                    borderRadius: 2
                }}
            />
            <Typography
                sx={{
                    ml: 2
                }}
            >
                {Math.round(procent)}%
            </Typography>
        </Box>
    )
}