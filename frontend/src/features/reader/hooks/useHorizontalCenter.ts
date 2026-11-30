"use client"

import { COMMENTS_DRAWER_WIDTH } from "@/constants/chapter-page"
import useOffsetEnabled from "./useOffsetEnabled"

export default function useHorizontalCenter() {
    const {offsetEnabled} = useOffsetEnabled()

    return offsetEnabled ? `calc((100% - ${COMMENTS_DRAWER_WIDTH}px)/2)` : "50%"
}