"use client"

import { useEffect } from "react"
import { Alert, Box, Button, CircularProgress, Stack, Typography } from "@mui/material"
import ThreadComment from "@/features/comment/components/ThreadComment"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { emptyFeed, fetchPostComments, publishPostComment } from "../states/slice"
import PostsInput from "./PostsInput"

export default function PostComments({ postId }: { postId: number }) {
    const dispatch = useAppDispatch()
    const actor = useAppSelector(selectAuthProfile)
    const key = `${postId}:${actor?.id ?? "guest"}`
    const feed = useAppSelector(state => state.posts.comments[key] ?? emptyFeed)
    useEffect(() => {
        dispatch(fetchPostComments({ key, postId }))
    }, [dispatch, key, postId])

    return (
        <Stack spacing={2} sx={{ pt: 2, borderTop: 1, borderColor: "divider" }}>
            <Typography variant="subtitle1" component="h3">Комментарии</Typography>
            {actor ? (
                <PostsInput label="Ваш комментарий" buttonLabel="Отправить" onSend={async text => {
                    await dispatch(publishPostComment({ key, postId, text })).unwrap()
                }} />
            ) : <Typography color="text.secondary">Войдите и выберите профиль, чтобы участвовать в обсуждении.</Typography>}
            {feed.ids.map(id => <ThreadComment key={id} threadId={id} />)}
            {feed.status === "loading" && <Box role="status" aria-label="Загрузка комментариев"><CircularProgress size={24} /></Box>}
            {feed.error && <Alert severity="error" action={<Button onClick={() => dispatch(fetchPostComments({ key, postId, more: feed.ids.length > 0 }))}>Повторить</Button>}>{feed.error}</Alert>}
            {feed.status === "succeeded" && !feed.ids.length && <Typography color="text.secondary">Здесь пока нет комментариев. Начните обсуждение.</Typography>}
            {feed.hasMore && feed.ids.length > 0 && feed.status !== "loading" && !feed.error && (
                <Button onClick={() => dispatch(fetchPostComments({ key, postId, more: true }))}>Ещё комментарии</Button>
            )}
        </Stack>
    )
}
