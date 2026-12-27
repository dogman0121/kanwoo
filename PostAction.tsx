"use client"

import { Box, IconButton, styled, Tooltip, Typography } from "@mui/material"
import { FavouriteFilledIcon, FavouriteOutlinedIcon } from "@/components/icons/FavouriteIcons"
import ThumbDownAltOutlinedIcon from "@mui/icons-material/ThumbDownAltOutlined"
import ThumbDownAltIcon from "@mui/icons-material/ThumbDownAlt"
import ReplyRoundedIcon from "@mui/icons-material/ReplyRounded"

export interface PostActionProps {
    userVote: -1 | 1 | null,
    likesCount: number,
    commentsCount: number,
    commentsOpen: boolean,
    pending?: boolean,
    onVoteUp: () => void,
    onVoteDown: () => void,
    onToggleComments: () => void,
}

const ActionButton = styled(IconButton)({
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
    onVoteUp,
    onVoteDown,
    onToggleComments,
}: PostActionProps) {
    return (
        <Box sx={{ display: "flex", gap: 2, mt: 0.4, ml: -1 }}>
            <Box role="group" aria-label="Лайки поста" sx={{ display: "flex", alignItems: "center" }}>
                <Tooltip title="Нравится">
                    <span>
                        <ActionButton
                            size="small"
                            aria-label={userVote === 1 ? "Убрать лайк" : "Поставить лайк"}
                            aria-pressed={userVote === 1}
                            disabled={pending}
                            onClick={onVoteUp}
                        >
                            {userVote === 1 ? <FavouriteFilledIcon /> : <FavouriteOutlinedIcon />}
                        </ActionButton>
                    </span>
                </Tooltip>
                <Typography color="text.secondary" variant="caption">{likesCount}</Typography>
            </Box>
            <Tooltip title="Не нравится">
                <span>
                    <ActionButton
                        size="small"
                        aria-label={userVote === -1 ? "Убрать дизлайк" : "Поставить дизлайк"}
                        aria-pressed={userVote === -1}
                        disabled={pending}
                        onClick={onVoteDown}
                    >
                        {userVote === -1 ? <ThumbDownAltIcon fontSize="small" /> : <ThumbDownAltOutlinedIcon fontSize="small" />}
                    </ActionButton>
                </span>
            </Tooltip>
            <Box role="group" aria-label="Комментарии поста" sx={{ display: "flex", alignItems: "center" }}>
                <Tooltip title="Комментарии">
                    <ActionButton
                        size="small"
                        aria-label="Комментарии к посту"
                        aria-expanded={commentsOpen}
                        onClick={onToggleComments}
                    >
                        <ReplyRoundedIcon fontSize="small" />
                    </ActionButton>
                </Tooltip>
                <Typography color="text.secondary" variant="caption">{commentsCount}</Typography>
            </Box>
        </Box>
    )
}
