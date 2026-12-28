import { EntityState } from "@reduxjs/toolkit"

export interface CommentsBlock {
    entityId: number | string,
    contextKey?: string,
    commentsIds: number[]
    cursor?: Record<string, unknown>,
    totalCount: number,
    hasMore: boolean,
    limit: number,
    status?: "idle" | "loading" | "succeeded" | "failed",
    error?: string | null,
    requestId?: string,
}

export type CommentsState = EntityState<CommentsBlock, number | string>

export const getCommentsBlockId = (block: CommentsBlock) => block.contextKey ?? block.entityId
