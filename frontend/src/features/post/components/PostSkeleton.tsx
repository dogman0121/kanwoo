import { Box, Paper, Skeleton, Stack } from "@mui/material"
import type { PaperProps } from "@mui/material"

interface PostSkeletonProps {
    variant?: PaperProps["variant"],
}

export default function PostSkeleton({ variant = "elevation" }: PostSkeletonProps) {
    return (
        <Paper variant={variant} aria-hidden="true" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2, minWidth: 0 }}>
            <Stack spacing={2}>
                <Stack direction="row" spacing={1.5}>
                    <Skeleton variant="circular" width={40} height={40} sx={{ flexShrink: 0 }} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack direction="row" spacing={1} sx={{ alignItems: "center" }}>
                            <Skeleton width="30%" />
                            <Skeleton width="15%" sx={{ fontSize: "0.75rem" }} />
                        </Stack>
                        <Skeleton />
                        <Skeleton width="90%" />
                        <Skeleton width="60%" />
                    </Box>
                </Stack>
                <Stack direction="row" spacing={2}>
                    <Skeleton variant="rounded" width={48} height={32} />
                    <Skeleton variant="circular" width={32} height={32} />
                    <Skeleton variant="rounded" width={48} height={32} />
                </Stack>
            </Stack>
        </Paper>
    )
}
