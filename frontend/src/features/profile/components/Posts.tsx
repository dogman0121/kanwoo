"use client"

import { useCallback, useEffect, useState, useTransition } from "react"
import { Paper, Stack, Typography } from "@mui/material"
import PostInput from "@/features/post/components/PostInput"
import PostsList from "@/features/post/components/PostsList"
import PostCard from "@/features/post/components/PostCard"
import PostDiscussion from "@/features/post/components/PostDiscussion"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { fetchPosts, publishPost } from "@/features/post/states/thunks"
import { selectPostsFeed, selectPostPublishing } from "@/features/post/states/selectors"
import { selectProfile } from "@/lib/state/features/profile-page/page/selectors"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"

export default function Posts() {
    const dispatch = useAppDispatch()
    const profile = useAppSelector(selectProfile)
    const actor = useAppSelector(selectAuthProfile)
    const slug = profile?.slug
    const key = `${slug}:${actor?.id ?? "guest"}`
    const state = useAppSelector(rootState => selectPostsFeed(rootState, key))
    const publishing = useAppSelector(selectPostPublishing)
    const isOwner = actor?.id === profile?.id
    const [isPending, startTransition] = useTransition()
    const pending = isPending || state.status === "idle"
    const [selectedPost, setSelectedPost] = useState<{ key: string, postId: number } | null>(null)
    const selectedPostId = selectedPost?.key === key ? selectedPost.postId : null

    const loadPosts = useCallback((more = false) => {
        if (!slug) return
        startTransition(async () => {
            await dispatch(fetchPosts({ key, slug, more }))
        })
    }, [dispatch, key, slug])

    useEffect(() => {
        setSelectedPost(null)
        loadPosts()
    }, [loadPosts])

    if (!profile) return null

    return (
        <Stack key={key} spacing={2}>
            {isOwner && (
                <Paper variant="outlined" sx={{ p: { xs: 2, sm: 3 }, borderRadius: 2 }}>
                    <Typography component="h2" variant="h6" sx={{ mb: 2 }}>Новый пост</Typography>
                    <PostInput pending={publishing} onSend={async text => { await dispatch(publishPost({ key, text })).unwrap() }} />
                </Paper>
            )}
            <PostsList
                loading={pending}
                error={Boolean(state.error)}
                hasMore={state.hasMore}
                dataLength={state.ids.length}
                onLoadMore={() => loadPosts(true)}
                onRetry={() => loadPosts(state.ids.length > 0)}
            >
                {state.ids.map(postId => (
                    <PostCard
                        key={postId}
                        postId={postId}
                        variant="outlined"
                        commentsOpen={selectedPostId === postId}
                        onOpenComments={() => setSelectedPost({ key, postId })}
                    />
                ))}
                {state.status === "succeeded" && !state.ids.length && (
                    <Paper variant="outlined" sx={{ p: 4, textAlign: "center", borderRadius: 2 }}>
                        <Typography variant="h6">Постов пока нет</Typography>
                        <Typography color="text.secondary">{isOwner ? "Поделитесь новостями или начните обсуждение." : "Здесь появятся публикации автора."}</Typography>
                    </Paper>
                )}
            </PostsList>
            {selectedPostId !== null && state.ids.includes(selectedPostId) && (
                <PostDiscussion 
                    key={`${key}:${selectedPostId}`} 
                    postId={selectedPostId} 
                    onClose={() => setSelectedPost(null)} 
                />
            )}
        </Stack>
    )
}
