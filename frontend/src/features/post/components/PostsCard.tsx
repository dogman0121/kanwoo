"use client"

import { useRef, useState } from "react"
import Link from "next/link"
import { Avatar, Box, IconButton, ListItemIcon, ListItemText, Menu, MenuItem, Paper, Stack, Typography } from "@mui/material"
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded"
import MoreVertIcon from '@mui/icons-material/MoreVert';
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import Confirmation from "@/components/Confirmation"
import { deletePost, setPostVote } from "../states/slice"
import PostComments from "./PostComments"
import PostAction from "./PostAction"
import { routes, toHref } from "@/constants/routes/main.routes"
import getPassedDateString from "@/lib/getPassedDateString"

export default function PostsCard({ id }: { id: number }) {
    const dispatch = useAppDispatch()
    const block = useAppSelector(state => state.posts.entities[id])
    const busy = useAppSelector(state => Boolean(state.posts.busy[id]))
    const [commentsOpen, setCommentsOpen] = useState(false)
    const [optionsMenuOpen, setOptionsMenuOpen] = useState(false)
    const optionsButtonRef = useRef<HTMLButtonElement>(null)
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
                    onToggleComments={() => setCommentsOpen(value => !value)}
                />
                {commentsOpen && <PostComments postId={id} />}
            </Stack>
            {context.can_delete && (
                <>
                    <IconButton
                        ref={optionsButtonRef}
                        aria-label="Действия с постом"
                        aria-haspopup="menu"
                        aria-controls={optionsMenuOpen ? `post-options-${id}` : undefined}
                        aria-expanded={optionsMenuOpen}
                        disabled={busy}
                        onClick={() => setOptionsMenuOpen(true)}
                        size="small"
                        sx={{
                            position: "absolute",
                            right: "5px",
                            top: "10px"
                        }}
                    >
                        <MoreVertIcon />
                    </IconButton>
                    <Menu
                        id={`post-options-${id}`}
                        open={optionsMenuOpen}
                        onClose={() => setOptionsMenuOpen(false)}
                        anchorEl={optionsButtonRef.current}
                    >
                        <Confirmation message="Удалить пост? Пост и его обсуждение исчезнут из профиля." onConfirm={() => {
                            setOptionsMenuOpen(false)
                            dispatch(deletePost(id))
                        }}>
                            <MenuItem disabled={busy}>
                                <ListItemIcon><DeleteOutlineRounded /></ListItemIcon>
                                <ListItemText>Удалить</ListItemText>
                            </MenuItem>
                        </Confirmation>
                    </Menu>
                </>
            )}
        </Paper>
    )
}
