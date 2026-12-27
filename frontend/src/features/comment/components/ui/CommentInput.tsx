"use client"

import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { Box, BoxProps, Button, ButtonProps, FormControl, FormControlProps, FormHelperText, IconButton, IconButtonProps, InputAdornment, InputBase, Paper, SvgIcon, SxProps, Typography, useTheme } from "@mui/material"
import { ChangeEvent, Children, MouseEvent, useState, useTransition } from "react"
import SendRoundedIcon from "@mui/icons-material/SendRounded"
import { MAX_COMMENT_LENGTH } from "@/constants/comments"
import { selectAuthProfile } from "@/features/auth/states/auth-profile/auth-profile.slice"
import { setAuthSnackbarOpen } from "@/features/global/states/app/slice"
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';

type CommentAuthorizedWithoutSizeProps = {
    onChange?: (event: ChangeEvent<HTMLInputElement>) => void
    onSend?: () => void
    value: string,
    disabled: boolean,
    placeholder?: string,
    sendLabel?: string,
    maxLength?: number,
    defaultOpen?: boolean,
    sx?: SxProps,
    open?: boolean,
    onOpen?: () => void,
    onClose?: () => void,
    slotProps?: {
        sendButton?: IconButtonProps
    }
}

type CommentAuthorizedWithSizeProps = {
    size: "small" | "medium",
    onSend?: (text: string) => void | Promise<unknown>,
    pending?: boolean,
    placeholder?: string,
    sendLabel?: string,
    maxLength?: number,
    sx?: SxProps,
    open?: boolean,
    onOpen?: () => void,
    onClose?: () => void,
    defaultOpen?: boolean,
    slotProps?: {
        sendButton?: IconButtonProps
    }
}

function InputContainer({
    children,
    sx,
    ...props
}: BoxProps) {
    return (
        <Box
            sx={{
                width: "100%",
                borderRadius: 2,
                border: "1px solid",
                borderColor: "divider",

                py: 1,
                px: 2,
                ...sx
            }}
            {...props}
        >
            {Children.map(children, c => c)}
        </Box>
    )
}

function MediumInputInner({
    onChange,
    value,
    disabled,
    defaultOpen = false,
    onClose,
    onOpen,
    onSend,
    sx,
    placeholder = "Введите текст комментария",
    sendLabel = "Отправить",
    maxLength = MAX_COMMENT_LENGTH
}: CommentAuthorizedWithoutSizeProps) {

    const [opened, setOpened] = useState(defaultOpen)

    const handleSend = (event: MouseEvent) => {
        event.stopPropagation()

        onSend?.()
    }

    const handleClose = () => {
        setOpened(false)
        onClose?.()
    }

    const handleOpen = () => {
        setOpened(true)
        onOpen?.()
    }

    if (!opened) {
        return (
            <InputContainer
                onClick={handleOpen}
                sx={{
                    display: "flex",
                    flexDirection: "column",
                    py: 2,
                    ...sx
                }}
            >
                <InputBase 
                    fullWidth
                    multiline
                    value={value}
                    onChange={onChange}
                    placeholder={placeholder}
                />
            </InputContainer>
        )
    }
    
    return (
        <InputContainer
            sx={{
                display: "flex",
                flexDirection: "column",
                py: 2,
                ...sx
            }}
        >
            <InputBase 
                fullWidth
                multiline
                value={value}
                onChange={onChange}
                placeholder={placeholder}
            />
            <Box
                sx={{
                    display: "flex",
                    justifyContent: "end",
                    alignItems: "center",
                    columnGap: 2,
                }}
            >
                <Typography> {value.length} / {maxLength} </Typography>
                <Box
                    sx={{
                        display: "flex",
                        gap: 1
                    }}
                >
                    <Button
                        variant="text"
                        size="small"
                        color = "inherit"
                        onClick={handleClose}
                    >
                        Отмена
                    </Button>
                    <Button
                        variant="contained"
                        size="small"
                        endIcon={<SendRoundedIcon />}
                        disabled={disabled}
                        onClick={handleSend}
                    >
                        {sendLabel}
                    </Button>
                </Box>
            </Box>
        </InputContainer>
    )
}

function SmallInputInner({
    value,
    onChange,
    disabled,
    defaultOpen = false,
    onSend,
    sx,
    slotProps = {},
    open,
    onOpen,
    onClose,
    ...props
}: CommentAuthorizedWithoutSizeProps) {
    const theme = useTheme()

    const handleSend = (event: MouseEvent) => {
        event.stopPropagation()
        
        onSend?.()
    }

    const handleOpen = () => {}


    if (!open) {
        return (
            <InputContainer
                onClick={() => onOpen?.()}
                sx={{
                    display: 'flex',
                    borderRadius: 4,
                    height: "42px",
                    ...sx
                }}
            >
                <Typography 
                    color="textSecondary" 
                    sx={{
                        my: "auto",
                        lineHeight: "1"
                    }}
                >
                    Введите комментарий
                </Typography>
            </InputContainer>
        )
    }

    return (
        <Box
            sx={{
                display: "flex",
                alignItems: "end",
                gap: 2,
            }}
        >
            <InputContainer
                sx={{
                    borderRadius: 4,
                    minHeight: "42px",

                    display: "flex",
                    flexDirection: "row",
                    ...sx
                }}
            >
                <InputBase 
                    fullWidth
                    autoFocus
                    multiline
                    maxRows={4}
                    value={value}
                    onChange={onChange}
                    placeholder="Введите текст комментария"
                    sx={{
                        py: 0.2
                    }}
                    endAdornment={
                        <InputAdornment position="end">
                            <IconButton
                                size="small"
                                onClick={() => onClose?.()}
                            >
                                <SvgIcon fontSize="small">
                                    <CloseRoundedIcon />
                                </SvgIcon>
                            </IconButton>
                        </InputAdornment>
                    }
                />
            </InputContainer>
            <IconButton 
                size="small" 
                disabled={disabled}
                onClick={handleSend}
                sx={{
                    bgcolor: theme.palette.primary.main,
                    color: theme.palette.primary.contrastText,
                    mb: "6px",

                    "&:hover": {
                        bgcolor: theme.palette.primary.main
                    },
                    "&.Mui-disabled": {
                        bgcolor: theme.palette.secondary.main
                    }
                }}
                {...slotProps.sendButton}
            >
                <SendRoundedIcon fontSize="small" />
            </IconButton>
        </Box>
    )
}

export default function CommentInput({
    size,
    onSend,
    onClose,
    pending = false,
    maxLength = MAX_COMMENT_LENGTH,
    ...props
}: CommentAuthorizedWithSizeProps  ) {
    const dispatch = useAppDispatch()

    const authProfile = useAppSelector(selectAuthProfile)

    const [isPending, startTransition] = useTransition()
    const [commentText, setCommentText] = useState("");

    const error = commentText.length > maxLength
    const [sendError, setSendError] = useState(false)

    const handleSend = () => {
        if (!authProfile)
            return dispatch(setAuthSnackbarOpen(true))

        if (commentText.trim() && !error && !isPending && !pending) {
            setSendError(false)
            startTransition(async () => {
                try {
                    await onSend?.(commentText.trim())
                    setCommentText("")
                } catch {
                    setSendError(true)
                }
            })
        }
    }

    const handleClose = () => {
        setCommentText("")
        onClose?.()
    }

    const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
        const text = event.target.value;

        setCommentText(text)
    }

    return (
        <FormControl
            fullWidth
        >
            { size=="small" ?
                <SmallInputInner 
                    onSend={handleSend}
                    disabled={pending || isPending || error || !commentText.trim()}
                    value={commentText}
                    onClose={handleClose}
                    onChange={handleChange}
                    {...props}
                />
                :
                <MediumInputInner 
                    maxLength={maxLength}
                    onSend={handleSend}
                    disabled={pending || isPending || error || !commentText.trim()}
                    value={commentText}
                    onClose={handleClose}
                    onChange={handleChange}
                    {...props}
                />
            }
            {sendError && <FormHelperText error role="alert">Не удалось отправить. Текст сохранён.</FormHelperText>}
        </FormControl>
    )
}
