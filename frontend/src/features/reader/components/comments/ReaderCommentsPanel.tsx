"use client"

import CommentsPanel from "@/features/comment/components/CommentsPanel";
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks";
import { fetchComments, selectCommentsBlockById, sendComment } from "../../states/comments/slice";
import { useEffect } from "react";
import { closeInput, openInput } from "@/features/comment/states/comments/slice";
import { selectCommentsInputAutoFocus } from "../../states/ui/slice";

interface ReaderCommentsPanelProps {
    chapterId: number | undefined
    open: boolean
    onClose: () => void
}

export default function ReaderCommentsPanel({ chapterId, open, onClose }: ReaderCommentsPanelProps) {
    const dispatch = useAppDispatch()
    const autoFocus = useAppSelector(selectCommentsInputAutoFocus)

    useEffect(() => {
        if (open && autoFocus) {
            dispatch(openInput({ parentCommentId: null, commentId: null }))
        } else {
            dispatch(closeInput())
        }
    }, [dispatch, open, autoFocus])

    const commentsBlock = useAppSelector(state => {
        if (chapterId == null) return null

        return selectCommentsBlockById(state, chapterId)
    })

    const handleLoadComments = () => {
        if (commentsBlock)
            dispatch(fetchComments(commentsBlock))
    }

    const handleSendComment = (text: string) => {
        if (commentsBlock) {
            dispatch(sendComment({commentsBlock: commentsBlock, text: text}))
        }
    }

    return (
        <CommentsPanel 
            open={open}
            onClose={onClose}
            commentsIds={commentsBlock?.commentsIds || []}
            hasMore={commentsBlock?.hasMore || false}
            onLoad={handleLoadComments}
            onSendComment={handleSendComment}
        />
    )
}
