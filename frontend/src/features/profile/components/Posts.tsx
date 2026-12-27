"use client"

import { useCallback, useEffect, useTransition } from "react"
import { Paper, Stack, Typography } from "@mui/material"
import PostsInput from "@/features/post/components/PostsInput"
import PostsList from "@/features/post/components/PostsList"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { emptyFeed, fetchPosts, publishPost } from "@/features/post/states/slice"
import { selectProfile } from "@/lib/state/features/profile-page/page/selectors"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"

export default function Posts() {
    const dispatch = useAppDispatch()
    const profile = useAppSelector(selectProfile)
    const actor = useAppSelector(selectAuthProfile)
    const slug = profile?.slug
    const key = `${slug}:${actor?.id ?? "guest"}`
    const feed = useAppSelector(state => state.posts.feeds[key] ?? emptyFeed)
    const publishing = useAppSelector(state => state.posts.publishing)
    const isOwner = actor?.id === profile?.id
    const [isPending, startTransition] = useTransition()

    const loadPosts = useCallback((more = false) => {
        if (!slug) return
        startTransition(async () => {
            await dispatch(fetchPosts({ key, slug, more }))
        })
    }, [dispatch, key, slug])

    useEffect(() => {
        loadPosts()
    }, [loadPosts])

    if (!profile) return null

    return (
        <Stack key={key} spacing={2}>
            {isOwner && (
                <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}>
                    <Typography component="h2" variant="h6" sx={{ mb: 2 }}>Новый пост</Typography>
                    <PostsInput pending={publishing} onSend={async text => { await dispatch(publishPost({ key, text })).unwrap() }} />
                </Paper>
            )}
            <PostsList feed={feed} isOwner={isOwner} pending={isPending || feed.status === "idle"}
                onRetry={() => loadPosts(feed.ids.length > 0)}
                onLoadMore={() => loadPosts(true)} />
        </Stack>
    )
}
