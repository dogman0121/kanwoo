"use client"

import { Box, Button, Paper, SxProps, Typography } from "@mui/material";
import EastRoundedIcon from '@mui/icons-material/EastRounded';
import CommentInput from "@/features/comment/components/ui/CommentInput";
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks";
import CommentsList from "./CommentsList";
import { useEffect } from "react";
import { Chapter } from "@/types/chapter";
import PreviewComment from "@/features/comment/components/PreviewComment";
import { openCommentsPanel, toggleCommentsPanelOpen } from "../../states/ui/slice";
import { addBlock, fetchCommentsPreview, selectCommentsBlockById } from "../../states/comments/slice";

export interface CommentsPreviewProps {
    children?: React.ReactNode,
    chapter: Chapter,
    sx?: SxProps
}

export default function CommentsPreview({
    chapter,
    sx
}: CommentsPreviewProps) {
    const dispatch = useAppDispatch()

    const commentsBlock = useAppSelector(state => selectCommentsBlockById(state, chapter.id))

    const handleShowComments = () => {
        dispatch(toggleCommentsPanelOpen())
    }

    useEffect(() => {
        if (!commentsBlock) {
            dispatch(addBlock(chapter.id))
            return
        }

        if (commentsBlock.status === "idle" && commentsBlock.commentsIds.length == 0 && commentsBlock.hasMore)
            dispatch(fetchCommentsPreview(chapter.id))
    }, [dispatch, chapter.id, commentsBlock])

    if (!commentsBlock) return

    return (
        <Paper
            elevation={1}
            sx={{
                width: "100%",
                borderRadius: 2,

                mx: "auto",
                p: 2,

                display: "flex",
                flexDirection: "column",
                gap: 2,
                ...sx
            }}
        >
            <Box
                sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center"
                }}
            >
                <Typography 
                    sx={{
                        fontWeight: 600,
                        fontSize: "18px"
                    }}
                >
                    {commentsBlock.totalCount ?? "-"} комментариев
                </Typography>
                <Button 
                    size="small" 
                    variant="contained" 
                    color="secondary" 
                    endIcon={<EastRoundedIcon />}
                    onClick={handleShowComments}
                    sx={{
                        "&:hover": {
                            bgcolor: "secondary.main"
                        }
                    }}
                >
                    Показать все
                </Button>
            </Box>
            <Paper
                elevation={2}
                sx={{
                    borderRadius: 1,

                    px: 3,
                    py: 2
                }}
            >
                <CommentsList>
                    {commentsBlock.totalCount === 0 ? (
                        <Typography color="textSecondary" align="center" sx={{ py: 2 }}>
                            Нет комментариев
                        </Typography>
                    ) : (
                        commentsBlock.commentsIds.slice(0, 3).map(
                            commentId => (
                                <PreviewComment
                                    commentId={commentId}
                                    key={`comment_preview_comment_${commentId}`}
                                />
                            )
                        )
                    )}
                </CommentsList>
            </Paper>
            <CommentInput 
                size="small"
                onOpen={() => dispatch(openCommentsPanel({ focused: true }))}
            />
        </Paper>
    )
}
