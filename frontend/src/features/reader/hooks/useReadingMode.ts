"use client"

import { ReadingModeEnum } from "@/features/translations/entities/reading-mode.enum"
import { useAppSelector } from "@/lib/state/hooks"
import { selectAligment } from "../states/reading-settings/selectors"
import type Reader from "../lib/reader"

export default function useReadingMode(reader: Reader | null): ReadingModeEnum | null {
    const aligment = useAppSelector(selectAligment)

    if (!reader) return null

    switch (aligment) {
        case "auto":
            return reader.getReadingMode()
        case "horizontal":
            return ReadingModeEnum.HORIZONTAL
        case "vertical":
            return ReadingModeEnum.VERTICAL
        default:
            return null
    }
}
