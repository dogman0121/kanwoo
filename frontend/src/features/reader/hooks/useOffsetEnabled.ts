"use client"

import { useAppSelector } from "@/lib/state/hooks"
import { selectCommentsPanelOpen } from "../states/reader.slice"
import { selectDeviceType } from "@/features/global/states/app/slice"

export default function useOffsetEnabled() {
    const commentsPanelOpen = useAppSelector(selectCommentsPanelOpen)

    const deviceType = useAppSelector(selectDeviceType)

    const offsetEnabled = commentsPanelOpen && deviceType == "desktop"
    
    return {
        offsetEnabled
    }
}