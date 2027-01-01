"use client"

import { Box, BoxProps, CircularProgress } from "@mui/material"
import theme from "@/constants/themes/main.theme"
import { useEffect, useRef } from "react"
import NoComments from "./NoComments"

export interface CommentsListProps {
    hasMore?: boolean,
    commentsLength: number,
    onNext?: () => void,
}

export default function CommentsList({
    hasMore = false,
    onNext,
    sx,
    commentsLength,
    children,
    ...props
}: CommentsListProps & BoxProps) {
    const sentinelRef = useRef<HTMLDivElement>(null)
    const onNextRef = useRef(onNext)

    useEffect(() => { onNextRef.current = onNext }, [onNext])

    useEffect(() => {
        if (!hasMore || !sentinelRef.current) return
        let requested = false
        // The viewport also respects clipping by ancestor dialogs and panels.
        const observer = new IntersectionObserver(entries => {
            if (requested || !entries.some(entry => entry.isIntersecting)) return
            requested = true
            onNextRef.current?.()
        })
        observer.observe(sentinelRef.current)
        return () => {
            requested = true
            observer.disconnect()
        }
    }, [hasMore, commentsLength])

    if (commentsLength === 0 && !hasMore) return <NoComments />

    return (
        <Box sx={{ display: "flex", flexDirection: "column", rowGap: theme.spacing(3), ...sx }} {...props}>
            {children}
            {hasMore && (
                <Box ref={sentinelRef} sx={{ display: "flex", justifyContent: "center", py: 2 }}>
                    <CircularProgress />
                </Box>
            )}
        </Box>
    )
}
