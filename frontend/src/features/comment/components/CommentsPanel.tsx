import BottomPanel, { BottomPanelBody, BottomPanelHeader } from "@/components/BottomPanel"
import { COMMENTS_DRAWER_WIDTH } from "@/constants/chapter-page"
import CommentInput from "@/features/comment/components/ui/CommentInput"
import CommentsList from "@/features/comment/components/CommentsList"
import NoComments from "@/features/comment/components/NoComments"
import LoadingBox from "@/components/loading/LoadingBox"
import { selectDeviceType } from "@/features/global/states/app/slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import { Box, Drawer, IconButton, Paper } from "@mui/material"
import { selectCommentBlockById, selectInputOpen, selectReplyContext } from "@/features/comment/states/comments/selectors"
import { addReply, closeInput, openInput, setInputContext } from "@/features/comment/states/comments/slice"
import ThreadComment from "./ThreadComment"
import { useId } from "react"

export interface CommentsPanelProps {
    commentsIds: number[],
    open: boolean,
    hasMore: boolean,
    onClose?: () => void,
    onOpen?: () => void,
    onLoad?: () => void,
    onSendComment?: (text: string, parentId?: number) => void | Promise<unknown>,
    loading?: boolean,
    error?: string | null,
    onRetry?: () => void,
    
}

export default function CommentsPanel({
    open,
    commentsIds,
    hasMore,
    onLoad,
    onSendComment,
    onOpen,
    onClose,
    loading = false,
    error,
    onRetry,
}: CommentsPanelProps) {
    const dispatch = useAppDispatch()
    const scrollId = useId()

    const deviceType = useAppSelector(selectDeviceType)
    const replyContext = useAppSelector(selectReplyContext)
    const inputOpen = useAppSelector(selectInputOpen)

    const replyComment = useAppSelector((state) => {
        if (!replyContext.commentId)
            return null
        
        return selectCommentBlockById(state, replyContext.commentId)
    })

    const handleAddComment = async (text: string) => {
        const { parentCommentId} = replyContext
        if (replyComment) {
            await dispatch(addReply({
                parentCommentId: parentCommentId, 
                comment: replyComment.comment.data, 
                text: text
            })).unwrap()
        } else {
            await onSendComment?.(text)
        }

        dispatch(setInputContext({parentCommentId: null, commentId: null}))
    }

    const handleLoad = () => {
        if (!open)
            return

        onLoad?.()
    }

    const inner = (
        <>
            <BottomPanelHeader
                component="h2"
                sx={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center"
                }}
            >
                Комментарии
                <IconButton aria-label="Закрыть комментарии" onClick={onClose}>
                    <CloseRoundedIcon />
                </IconButton>
            </BottomPanelHeader>
            <Box
                id={scrollId}
                sx={{
                    px: 3,
                    py: 2,
                    overflowY: "scroll",
                    scrollbarWidth: "none",
                    flex: 1,
                    minHeight: 0,
                    width: "100%",

                    "&::-webkit-scrollbar": {
                        display: "none"
                    }
                }}
            >
                <LoadingBox
                    loading={loading && commentsIds.length === 0}
                    error={Boolean(error) && !loading && commentsIds.length === 0}
                    errorMessage={error ?? undefined}
                    onRetry={onRetry}
                >
                    {!hasMore && commentsIds.length == 0 ?
                        <NoComments />
                        :
                        <CommentsList
                            scrollableTarget={scrollId}
                            commentsLength={commentsIds.length}
                            hasMore={hasMore && !loading && !error}
                            onNext={handleLoad}
                        >
                            {commentsIds.map(commentId => (
                                <ThreadComment
                                    threadId={commentId}
                                    key={`comment_list_${commentId}`}
                                    disableReplyInput
                                />
                            ))}
                        </CommentsList>
                    }
                </LoadingBox>
                {commentsIds.length > 0 && (loading || error) && (
                    <LoadingBox loading={loading} error={Boolean(error) && !loading}
                        errorMessage={error ?? undefined} onRetry={onRetry} />
                )}
            </Box>
            <Paper
                elevation={1}
                square
                sx={{
                    position: "relative",
                    flexShrink: 0,
                    width: "100%"
                }}
            >
                {replyComment && (
                    <Box
                        sx={{
                            bgcolor: "background.paper",
                            borderRadius: "0",
                            borderTopLeftRadius: "6px",
                            borderTopRightRadius: "6px"
                        }}
                    >
                        <BottomPanelBody
                            sx={{
                                py: 1,
                                display: "flex",
                                flexDirection: "row",
                                justifyContent: "space-between",
                                alignItems: "center"
                            }}
                        >
                            <Box>
                                Ответ для {replyComment.comment.data.creator.name}
                            </Box>
                            <IconButton 
                                size="small" 
                                onClick={() => dispatch(setInputContext({parentCommentId: null, commentId: null}))}
                            >
                                <CloseRoundedIcon 
                                    sx={{
                                        fontSize: "20px"
                                    }}
                                />
                            </IconButton>
                            
                        </BottomPanelBody>
                    </Box>
                )}
                <BottomPanelBody
                    sx={{
                        borderTop: "1px solid",
                        borderColor: "divider",
                        width: "100%",
                    }}
                >
                    <CommentInput 
                        size="small" 
                        slotProps={{ sendButton: { "aria-label": "Отправить комментарий" } }}
                        onSend={handleAddComment}
                        onOpen={() => dispatch(openInput({
                            parentCommentId: null, 
                            commentId: null
                        }))}
                        onClose={() => dispatch(closeInput())}
                        open={open && inputOpen}
                    />
                </BottomPanelBody>
            </Paper>
        </>
    )


    return (
        <>
            {deviceType == "mobile" ?
                <BottomPanel
                    open={open}
                    onOpen={onOpen}
                    onClose={onClose}
                    sx={{
                        height: "65%",
                        display: "flex",
                        flexDirection: "column",
                        maxWidth: "100vw",
                        overflow: "hidden"
                    }}
                >
                   {inner}
                </BottomPanel>
                :
                <Drawer
                    open={open}
                    variant="persistent"
                    onClose={onClose}
                    slotProps={{
                        paper: {
                            className: "mui-fixed",
                            elevation: 1
                        }
                    }}
                    
                    anchor="right"
                    sx={{
                        "& > .MuiPaper-root": {
                            height: "100%"
                        }
                    }}
                >
                    <Box
                        sx={{
                            width: `${COMMENTS_DRAWER_WIDTH}px`,
                            height: "100%",
                            display: "flex",
                            flexDirection: "column",
                        }}
                    >
                        {inner}
                    </Box>
                </Drawer>
            }
        </>
    )
}
