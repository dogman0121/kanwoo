"use client"

import Link from "next/link"
import { Avatar, Box, Paper, Stack, Typography } from "@mui/material"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { setPostVote } from "../states/thunks"
import { selectPostById, selectPostBusy } from "../states/selectors"
import PostAction from "./PostAction"
import PostOptions from "./PostOptions"
import { routes, toHref } from "@/constants/routes/main.routes"
import getPassedDateString from "@/lib/getPassedDateString"

interface PostsCardProps {
    id: number,
    commentsOpen?: boolean,
    onClickCommentsButton?: () => void,
}

export default function PostsCard({ id, commentsOpen = false, onClickCommentsButton }: PostsCardProps) {
    const dispatch = useAppDispatch()
    const block = useAppSelector(state => selectPostById(state, id))
    const busy = useAppSelector(state => selectPostBusy(state, id))

    if (!block) return null

    const { data: post, context } = block

    return (
        <Paper 
            component="article" 
            variant="outlined" 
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
                        href={`/profiles/${post.creator.slug}`} 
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
                <PostAction
                    userVote={context.vote}
                    likesCount={post.likes_count}
                    commentsCount={post.comments_count}
                    commentsOpen={commentsOpen}
                    pending={busy}
                    onVoteUp={() => dispatch(setPostVote({ id, vote: 1 }))}
                    onVoteDown={() => dispatch(setPostVote({ id, vote: -1 }))}
                    onClickCommentsButton={onClickCommentsButton ?? (() => {})}
                />
            </Stack>
            <Box sx={{ position: "absolute", right: "5px", top: "10px" }}>
                <PostOptions id={id} />
            </Box>
        </Paper>
    )
}
