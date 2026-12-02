"use client"

import { useAppSelector } from "@/lib/state/hooks"
import { selectOffsetEnabled } from "../states/ui/slice"

export default function useOffsetEnabled() {
    const offsetEnabled = useAppSelector(selectOffsetEnabled)
    
    return {
        offsetEnabled
    }
}
