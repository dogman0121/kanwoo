import { FavouriteFilledIcon, FavouriteOutlinedIcon } from "@/components/icons/FavouriteIcons"
import { Box, IconButton, styled, SvgIcon, Tooltip, Typography } from "@mui/material"
import ReplyRoundedIcon from '@mui/icons-material/ReplyRounded';
import ThumbDownAltOutlinedIcon from '@mui/icons-material/ThumbDownAltOutlined';
import ThumbDownAltIcon from '@mui/icons-material/ThumbDownAlt';

export interface CommentActionsProps {
    onVoteUp: () => void,
    onVoteDown: () => void,
    userVote: number | null,
    votes: number,
    onClickReplyButton: () => void
}

const VoteAction = styled(IconButton, {
    shouldForwardProp: (prop) => prop !== "selected"
})<{selected?: boolean}>(({theme}) => ({
    width: 32,
    height: 32,
    padding: 4,

    variants: [
        {
            props: {selected: true},
            style: () => ({
                
            })
        }
    ]
}))

export default function CommentActions({
    onVoteUp,
    onVoteDown,
    onClickReplyButton,
    userVote,
    votes
}: CommentActionsProps) {
    return (
        <Box
            sx={{
                mt: 0.4,
                ml: -1,

                display: "flex",
                gap: 2
            }}
        >
            <Box
                sx={{
                    display: "flex",
                    alignItems: "center"
                }}
            >
                <Tooltip title="Нравится">
                    <VoteAction 
                        size="small" onClick={onVoteUp}
                    >
                        {userVote == 1 ?
                            <FavouriteFilledIcon />
                            :
                            <FavouriteOutlinedIcon />
                        }
                    </VoteAction>
                </Tooltip>
                <Typography color="textSecondary" variant="caption">
                    {votes}
                </Typography>
            </Box>
            <Tooltip title="Не нравится">
                <VoteAction 
                    size="small" 
                    onClick={onVoteDown} 
                >
                    <SvgIcon fontSize="small">
                        {userVote == -1 ?
                            <ThumbDownAltIcon/>
                            :
                            <ThumbDownAltOutlinedIcon/>
                        }
                    </SvgIcon>
                </VoteAction>
            </Tooltip>
            <Tooltip title="Ответить">
                <VoteAction size="small" onClick={onClickReplyButton}>
                    <ReplyRoundedIcon />
                </VoteAction>
            </Tooltip>
        </Box>
    )
}