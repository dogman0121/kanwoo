"use client"

import { Box, Chip, IconButton, styled, Tooltip, Typography, useTheme } from "@mui/material"
import { FavouriteFilledIcon, FavouriteOutlinedIcon } from "@/components/icons/FavouriteIcons"
import ThumbDownAltOutlinedIcon from "@mui/icons-material/ThumbDownAltOutlined"
import ThumbDownAltIcon from "@mui/icons-material/ThumbDownAlt"
import CommentsIcon from "@/components/icons/CommentsIcon"

export interface PostActionsProps {
    userVote: -1 | 1 | null,
    likesCount: number,
    commentsCount?: number,
    commentsOpen?: boolean,
    voting?: boolean,
    onVoteUp: () => void,
    onVoteDown: () => void,
    onOpenComments?: () => void,
}

const VoteAction = styled(IconButton)({
    width: 32,
    height: 32,
    padding: 4,
})

export default function PostActions({
    userVote,
    likesCount,
    commentsCount = 0,
    commentsOpen = false,
    voting = false,
    onVoteUp,
    onVoteDown,
    onOpenComments,
}: PostActionsProps) {
    const theme = useTheme()

    return (
        <Box sx={{ display: "flex", gap: 2, mt: 0.4, ml: -1 }}>
            <Box role="group" aria-label="Лайки поста" sx={{ display: "flex", alignItems: "center" }}>
                <Tooltip title="Нравится">
                    <span>
                        <VoteAction
                            size="small"
                        disabled={voting}
                            aria-label={userVote === 1 ? "Убрать лайк" : "Поставить лайк"}
                            aria-pressed={userVote === 1}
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
                            disabled={voting}
                        aria-label={userVote === -1 ? "Убрать дизлайк" : "Поставить дизлайк"}
                        aria-pressed={userVote === -1}
                        onClick={onVoteDown}
                    >
                        {userVote === -1 ? <ThumbDownAltIcon fontSize="small" /> : <ThumbDownAltOutlinedIcon fontSize="small" />}
                    </VoteAction>
                </span>
            </Tooltip>
            {onOpenComments && <Box role="group" aria-label="Комментарии поста" sx={{ display: "flex", alignItems: "center" }}>
                <Tooltip title="Комментарии">
                    <Chip
                        sx={{
                            bgcolor: "transparent",
                            "&:hover": {
                                bgcolor: theme.vars?.palette.action.hover
                            }
                        }}
                        icon={
                            <CommentsIcon fontSize="small"/>
                        }
                        label={commentsCount}
                        aria-label="Комментарии к посту"
                        aria-expanded={commentsOpen}
                        onClick={onOpenComments}
                    />
                </Tooltip>
            </Box>}
        </Box>
    )
}
