"use client"

import { Alert, Button, Paper, Stack, Typography } from "@mui/material"
import PostSkeleton from "@/components/skeleton/PostSkeleton"
import type { Feed } from "../states/slice"
import PostsCard from "./PostsCard"

interface PostsListProps {
    feed: Feed,
    isOwner: boolean,
    pending: boolean,
    onLoadMore: () => void,
    onRetry: () => void,
}

export default function PostsList({ feed, isOwner, pending, onLoadMore, onRetry }: PostsListProps) {
    return (
        <Stack spacing={2}>
            {feed.ids.map(id => <PostsCard key={id} id={id} />)}
            {pending && (
                <Stack spacing={2} role="status" aria-label="Загрузка постов">
                    <PostSkeleton />
                    <PostSkeleton />
                </Stack>
            )}
            {!pending && feed.error && <Alert severity="error" action={<Button onClick={onRetry}>Повторить</Button>}>{feed.error}</Alert>}
            {!pending && feed.status === "succeeded" && !feed.ids.length && (
                <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderRadius: 2 }}>
                    <Typography variant="h6">Постов пока нет</Typography>
                    <Typography color="text.secondary">{isOwner ? "Поделитесь новостями или начните обсуждение." : "Здесь появятся публикации автора."}</Typography>
                </Paper>
            )}
            {feed.hasMore && feed.ids.length > 0 && !pending && !feed.error && (
                <Button variant="outlined" onClick={onLoadMore}>Загрузить ещё</Button>
            )}
        </Stack>
    )
}
