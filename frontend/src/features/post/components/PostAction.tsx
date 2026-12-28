"use client"

import { Box, IconButton, styled, SvgIcon, Tooltip, Typography } from "@mui/material"
import { FavouriteFilledIcon, FavouriteOutlinedIcon } from "@/components/icons/FavouriteIcons"
import ThumbDownAltOutlinedIcon from "@mui/icons-material/ThumbDownAltOutlined"
import ThumbDownAltIcon from "@mui/icons-material/ThumbDownAlt"
import CommentsIcon from "@/components/icons/CommentsIcon"

export interface PostActionProps {
    userVote: -1 | 1 | null,
    likesCount: number,
    commentsCount: number,
    commentsOpen: boolean,
    pending?: boolean,
    showComments?: boolean,
    onVoteUp: () => void,
    onVoteDown: () => void,
    onClickCommentsButton: () => void,
}

const VoteAction = styled(IconButton)({
    width: 32,
    height: 32,
    padding: 4,
})

export default function PostAction({
    userVote,
    likesCount,
    commentsCount,
    commentsOpen,
    pending = false,
    showComments = true,
    onVoteUp,
    onVoteDown,
    onClickCommentsButton,
}: PostActionProps) {
    return (
        <Box sx={{ display: "flex", gap: 2, mt: 0.4, ml: -1 }}>
            <Box role="group" aria-label="Лайки поста" sx={{ display: "flex", alignItems: "center" }}>
                <Tooltip title="Нравится">
                    <span>
                        <VoteAction
                            size="small"
                            aria-label={userVote === 1 ? "Убрать лайк" : "Поставить лайк"}
                            aria-pressed={userVote === 1}
                            disabled={pending}
                            onClick={onVoteUp}
                        >
                            {userVote === 1 ? <FavouriteFilledIcon /> : <FavouriteOutlinedIcon />}
                        </VoteAction>
                    </span>
                </Tooltip>
                <Typography color="text.secondary" variant="caption">{likesCount}</Typography>
            </Box>
            <Tooltip title="Не нравится">
                <span>
                    <VoteAction
                        size="small"
                        aria-label={userVote === -1 ? "Убрать дизлайк" : "Поставить дизлайк"}
                        aria-pressed={userVote === -1}
                        disabled={pending}
                        onClick={onVoteDown}
                    >
                        <SvgIcon fontSize="small">
                            {userVote === -1 ? <ThumbDownAltIcon /> : <ThumbDownAltOutlinedIcon />}
                        </SvgIcon>
                    </VoteAction>
                </span>
            </Tooltip>
            {showComments && <Box role="group" aria-label="Комментарии поста" sx={{ display: "flex", alignItems: "center" }}>
                <Tooltip title="Комментарии">
                    <VoteAction
                        size="small"
                        aria-label="Комментарии к посту"
                        aria-expanded={commentsOpen}
                        onClick={onClickCommentsButton}
                    >
                        <CommentsIcon fontSize="small"/>
                    </VoteAction>
                </Tooltip>
                <Typography color="text.secondary" variant="caption">{commentsCount}</Typography>
            </Box>}
        </Box>
    )
}
