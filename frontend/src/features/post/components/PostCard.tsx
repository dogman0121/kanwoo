"use client"

import Link from "next/link"
import { Avatar, Box, Paper, Stack, Typography } from "@mui/material"
import type { PaperProps } from "@mui/material"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { setPostVote } from "../states/thunks"
import { selectPostById, selectPostVoting } from "../states/selectors"
import PostActions from "./PostActions"
import PostOptions from "./PostOptions"
import { routes, toHref } from "@/constants/routes/main.routes"
import getPassedDateString from "@/lib/getPassedDateString"

interface PostCardProps {
    postId: number,
    variant?: PaperProps["variant"],
    commentsOpen?: boolean,
    onOpenComments?: () => void,
}

export default function PostCard({ postId, variant = "elevation", commentsOpen = false, onOpenComments }: PostCardProps) {
    const dispatch = useAppDispatch()
    const block = useAppSelector(state => selectPostById(state, postId))

    const voting = useAppSelector(state => selectPostVoting(state, postId))

    if (!block) return null

    const { data: post, context } = block

    return (
        <Paper
            component="article"
            variant={variant}
            sx={{
                position: "relative",
                p: {
                    xs: 2,
                    sm: 3
                },
                borderRadius: 2,
                minWidth: 0
            }}
        >
            <Stack spacing={2}>
                <Box
                    sx={{
                        display: "flex",
                        flexDirection: "row",
                        gap: 1.5
                    }}
                >
                    <Avatar
                        src={post.creator.avatar}
                        alt={post.creator.name}
                        component={Link}
                        href={toHref(routes.profiles.item, { slug: post.creator.slug })}
                    />
                    <Box
                        sx={{
                            flex: 1,
                            minWidth: 0
                        }}
                    >
                        <Box
                            sx={{
                                display: "flex",
                                flexDirection: "row",
                                alignItems: "end",
                                gap: 1
                            }}
                        >
                            <Typography
                                component={Link}
                                href={toHref(routes.profiles.item, {slug: post.creator.slug})}
                                sx={{
                                    color: "text.primary",
                                    fontWeight: 600,
                                    textDecoration: "none"
                                }}
                            >
                                {post.creator.name}
                            </Typography>
                            <Typography
                                component="time"
                                dateTime={post.created_at}
                                sx={{ display: "block" }}
                                variant="caption"
                                color="textSecondary"
                            >
                                {getPassedDateString(post.created_at)}
                            </Typography>
                        </Box>
                        <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{post.text}</Typography>
                    </Box>
                </Box>
                <PostActions
                    voting={voting}
                    userVote={context.vote}
                    likesCount={post.likes_count}
                    commentsCount={post.comments_count}
                    commentsOpen={commentsOpen}
                    onVoteUp={() => dispatch(setPostVote({ postId, vote: 1 }))}
                    onVoteDown={() => dispatch(setPostVote({ postId, vote: -1 }))}
                    onOpenComments={onOpenComments}
                />
            </Stack>
            <Box sx={{ position: "absolute", right: "5px", top: "10px" }}>
                <PostOptions postId={postId} />
            </Box>
        </Paper>
    )
}
