"use client"

import { useAppSelector } from "@/lib/state/hooks";
import { Box, Chip, useTheme } from "@mui/material";
import { selectPageNumber } from "../../../states/reading-settings/selectors";
import { selectCurrentChapter, selectCurrentPageNumber } from "../../../states/reader/selectors";

export default function HorizontalProgressBar() {
    const enabled = useAppSelector(selectPageNumber)

    const currentChapter = useAppSelector(selectCurrentChapter)
    const currPageNumber = useAppSelector(selectCurrentPageNumber)

    if (!enabled || !currentChapter) return

    return (
        <Chip
            size="small"
            sx={{
                bgcolor: "rgba(0, 0, 0, 0.6)",
            }}
            label={`${currPageNumber + 1} из ${currentChapter.pages!.length}`} 
        />
    )
}