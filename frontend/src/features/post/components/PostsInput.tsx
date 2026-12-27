"use client"

import CommentInput from "@/features/comment/components/ui/CommentInput"
import { MAX_POST_LENGTH } from "../constants"

export interface PostsInputProps {
    onSend: (text: string) => Promise<void>,
    pending?: boolean,
    label?: string,
    buttonLabel?: string,
}

export default function PostsInput({ onSend, pending = false, label = "О чём хотите рассказать?", buttonLabel = "Опубликовать" }: PostsInputProps) {
    return <CommentInput size="medium" defaultOpen maxLength={MAX_POST_LENGTH} pending={pending} placeholder={label} sendLabel={buttonLabel} onSend={onSend} />
}
