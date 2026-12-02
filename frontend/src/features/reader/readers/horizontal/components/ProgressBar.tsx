"use client"

import { useAppSelector } from "@/lib/state/hooks";
import { Chip } from "@mui/material";
import { selectCurrentChapter, selectCurrentPageNumber } from "../../../states/reader/selectors";

export default function HorizontalProgressBar() {
    const currentChapter = useAppSelector(selectCurrentChapter)
    const currPageNumber = useAppSelector(selectCurrentPageNumber)

    if (!currentChapter) return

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
