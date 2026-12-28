"use client"

import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import { Avatar, Box, Dialog, DialogContent, DialogTitle, Divider, IconButton, Stack, Typography } from "@mui/material"
import { selectDeviceType } from "@/features/global/states/app/slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import PostComments, { PostCommentInput } from "./PostComments"
import PostAction from "./PostAction"
import PostOptions from "./PostOptions"
import { selectPostById, selectPostBusy } from "../states/selectors"
import { setPostVote } from "../states/thunks"
import { useId } from "react"
import Link from "next/link"
import { routes, toHref } from "@/constants/routes/main.routes"
import getPassedDateString from "@/lib/getPassedDateString"

export default function PostDiscussion({ postId, onClose }: { postId: number, onClose: () => void }) {
    const scrollId = useId()
    const titleId = useId()
    const dispatch = useAppDispatch()
    const deviceType = useAppSelector(selectDeviceType)
    const block = useAppSelector(state => selectPostById(state, postId))
    const busy = useAppSelector(state => selectPostBusy(state, postId))
    if (!block) return null

    if (deviceType === "mobile") {
        return <PostComments postId={postId} onClose={onClose} />
    }

    const { data: post, context } = block
    const authorHref = toHref(routes.profiles.item, { slug: post.creator.slug })

    return (
        <Dialog open onClose={onClose} fullWidth maxWidth="md" aria-labelledby={titleId}
            slotProps={{ paper: {
                style: {
                    width: 640,
                },
            } }}>
            <DialogTitle 
                id={`${titleId}-header`} 
            >
                <Box 
                    sx={{ 
                        display: "flex", 
                        alignItems: "center", 
                        gap: 1.5 
                    }}
                >
                    <Avatar 
                        src={post.creator.avatar} 
                        alt={post.creator.name} 
                    />
                    <Box 
                        sx={{ 
                            flex: 1, 
                            minWidth: 0 
                        }}
                    >
                        <Typography 
                            id={titleId} 
                            component={Link} 
                            href={authorHref}
                            sx={{ 
                                color: "text.primary", 
                                fontWeight: 600, 
                                textDecoration: "none", 
                            }}
                        >
                            {post.creator.name}
                        </Typography>
                        <Typography 
                            component="time" 
                            dateTime={post.created_at} 
                            variant="caption" 
                            color="textSecondary" 
                            sx={{ display: "block" }}
                        >
                            {getPassedDateString(post.created_at)}
                        </Typography>
                    </Box>
                    <PostOptions id={postId} />
                    <IconButton aria-label="Закрыть комментарии" onClick={onClose}>
                        <CloseRoundedIcon />
                    </IconButton>
                </Box>
            </DialogTitle>
            <DialogContent sx={{ display: "flex", flexDirection: "column", overflow: "hidden", minHeight: 0 }}>
                <Box id={scrollId} sx={{ overflowY: "auto", flex: 1, minHeight: 0 }}>
                    <Stack>
                        <Typography sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>{post.text}</Typography>
                        <PostAction
                            userVote={context.vote}
                            likesCount={post.likes_count}
                            commentsCount={post.comments_count}
                            commentsOpen
                            showComments={false}
                            pending={busy}
                            onVoteUp={() => dispatch(setPostVote({ id: postId, vote: 1 }))}
                            onVoteDown={() => dispatch(setPostVote({ id: postId, vote: -1 }))}
                            onClickCommentsButton={onClose}
                        />
                    </Stack>
                    <Divider sx={{my: 1}}/>
                    <PostComments postId={postId} scrollableTarget={scrollId} />
                </Box>
                <Box component="footer" sx={{ flexShrink: 0, mt: 2 }}>
                    <PostCommentInput postId={postId} />
                </Box>
            </DialogContent>
        </Dialog>
    )
}
