"use client"

import { useEffect } from "react"
import { Stack, Typography } from "@mui/material"
import LoadingBox from "@/components/loading/LoadingBox"
import CommentsPanel from "@/features/comment/components/CommentsPanel"
import CommentsList from "@/features/comment/components/CommentsList"
import ThreadComment from "@/features/comment/components/ThreadComment"
import CommentInput from "@/features/comment/components/ui/CommentInput"
import { closeInput, setInputContext } from "@/features/comment/states/comments/slice"
import { useAppDispatch, useAppSelector, useAppStore } from "@/lib/state/hooks"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { selectDeviceType } from "@/features/global/states/app/slice"
import { addBlock, fetchComments, sendComment } from "../states/comments/slice"
import { getPostCommentsKey, selectCommentsBlockById } from "../states/comments/selectors"

interface PostCommentsProps {
    postId: number,
    onClose?: () => void,
    scrollableTarget?: string,
}

export function PostCommentInput({ postId }: { postId: number }) {
    const dispatch = useAppDispatch()
    const actorId = useAppSelector(state => selectAuthProfile(state)?.id)
    const key = getPostCommentsKey(postId, actorId)
    const block = useAppSelector(state => selectCommentsBlockById(state, key))

    const handleSend = async (text: string) => {
        if (!block) throw new Error("Comments are not initialized")
        await dispatch(sendComment({ commentsBlock: block, text })).unwrap()
    }

    return <CommentInput key={key} size="medium" defaultOpen onSend={handleSend} />
}

export default function PostComments({ postId, onClose, scrollableTarget }: PostCommentsProps) {
    const dispatch = useAppDispatch()
    const store = useAppStore()
    const deviceType = useAppSelector(selectDeviceType)
    const actorId = useAppSelector(state => selectAuthProfile(state)?.id)
    const key = getPostCommentsKey(postId, actorId)
    const block = useAppSelector(state => selectCommentsBlockById(state, key))
    const ids = block?.commentsIds ?? []
    const status = block?.status ?? "idle"
    const loading = status === "idle" || status === "loading"

    useEffect(() => {
        dispatch(addBlock({ entityId: postId, contextKey: key }))
        const currentBlock = selectCommentsBlockById(store.getState(), key)
        if (currentBlock) dispatch(fetchComments(currentBlock))
    }, [dispatch, store, key, postId])

    useEffect(() => {
        const resetInput = () => {
            dispatch(closeInput())
            dispatch(setInputContext({ parentCommentId: null, commentId: null }))
        }
        resetInput()
        return resetInput
    }, [dispatch, key])

    const loadComments = () => {
        if (block) dispatch(fetchComments(block))
    }
    const handleSend = async (text: string) => {
        if (!block) throw new Error("Comments are not initialized")
        await dispatch(sendComment({ commentsBlock: block, text })).unwrap()
    }

    if (deviceType === "mobile") {
        return <CommentsPanel
            key={key}
            open
            onClose={onClose}
            commentsIds={ids}
            hasMore={block?.hasMore ?? true}
            loading={loading}
            error={block?.error}
            onRetry={loadComments}
            onLoad={loadComments}
            onSendComment={handleSend}
        />
    }

    return (
        <Stack key={key}>
            <Typography variant="subtitle1" component="h3">Комментарии</Typography>
            <LoadingBox
                loading={loading && ids.length === 0}
                error={Boolean(block?.error) && !loading && ids.length === 0}
                errorMessage={block?.error ?? undefined}
                onRetry={loadComments}
                sx={{
                    mt: 2
                }}
            >
                <CommentsList
                    scrollableTarget={scrollableTarget}
                    commentsLength={ids.length}
                    hasMore={Boolean(block?.hasMore && !loading && !block?.error)}
                    onNext={loadComments}
                >
                    {ids.map(id => <ThreadComment key={id} threadId={id} />)}
                </CommentsList>
            </LoadingBox>
            {ids.length > 0 && (loading || block?.error) && (
                <LoadingBox loading={loading} error={Boolean(block?.error) && !loading}
                    errorMessage={block?.error ?? undefined} onRetry={loadComments} />
            )}
        </Stack>
    )
}
