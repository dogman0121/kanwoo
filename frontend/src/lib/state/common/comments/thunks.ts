import { createAsyncThunk } from "@reduxjs/toolkit"
import { CommentsBlock, CommentsState, getCommentsBlockId } from "./state"
import { chapterClientApi } from "@/features/chapter/api/client.api"
import { mangaClientApi } from "@/lib/fetch/features/manga/client.api"
import { CursorPagination, SuccessResponse } from "@/lib/fetch/api-response.types"
import { addComment, addCommentList } from "@/features/comment/states/comments/slice"
import { Comment, CommentContext } from "@/features/comment/types"
import { addThread, addThreadsList } from "@/features/comment/states/threads/slice"
import { commentsClientApi } from "@/features/comment/api/client.api"

export interface CommentsOptions<State = unknown> {
    type: "manga" | "chapter" | "post",
    selectState?: (state: State) => CommentsState,
    isCurrentContext?: (state: State, block: CommentsBlock) => boolean,
}

export function makeThunks<State = unknown>(
    sliceName: string, 
    options: CommentsOptions<State>
) {
    const fetchCommentsPreview = createAsyncThunk(
        `${sliceName}/fetchPreviewStatus`,
        async (entityId: number | string, thunkAPI) => {
            let response: SuccessResponse<Comment[], {total_count: number}, CommentContext[], CursorPagination, null> | null = null;
            switch (options.type) {
                case "chapter":
                    response = await chapterClientApi.getCommentsPreview(entityId as number)
                    break
                case "manga":
                    response = await mangaClientApi.getCommentsPreview(entityId as string)
                    break
                case "post":
                    response = await commentsClientApi.getPreview("post", entityId)
                    break
            }

            if (!response) throw new Error("Failed to fetch preview")
            
            thunkAPI.dispatch(addThreadsList({comments: response.data}))
            thunkAPI.dispatch(addCommentList(
                response.data.map((c, idx) => ({
                    data: c,
                    context: response.context[idx]
                }))
            ))

            return {
                entityId: entityId,
                response: response
            }
        },
        { condition: (entityId, api) => options.selectState?.(api.getState() as State).entities[entityId]?.status !== "loading" }
    )

    const fetchComments = createAsyncThunk(
        `${sliceName}/fetchCommentsStatus`,
        async (commentsBlock: CommentsBlock, thunkAPI) => {
            let response: SuccessResponse<Comment[], null, CommentContext[], CursorPagination, null> | null = null;
            switch (options.type) {
                case "chapter":
                    response = await chapterClientApi.getComments(commentsBlock.entityId as number, commentsBlock.cursor, commentsBlock.limit)
                    break
                case "manga":
                    response = await mangaClientApi.getComments(commentsBlock.entityId as string, commentsBlock.cursor, commentsBlock.limit)
                    break
                case "post":
                    response = await commentsClientApi.getComments("post", commentsBlock.entityId, commentsBlock.cursor, commentsBlock.limit)
                    break

            }

            if (!response) throw new Error("Failed to fetch comments")

            const state = thunkAPI.getState() as State
            const blockId = getCommentsBlockId(commentsBlock)
            const currentBlock = options.selectState?.(state).entities[blockId]
            if ((options.selectState && currentBlock?.requestId !== thunkAPI.requestId)
                || (options.isCurrentContext && !options.isCurrentContext(state, commentsBlock))) {
                return thunkAPI.rejectWithValue("Comments context changed")
            }

            thunkAPI.dispatch(addThreadsList({comments: response.data}))
            thunkAPI.dispatch(addCommentList(
                response.data.map((c, idx) => ({
                    data: c,
                    context: response.context[idx]
                }))
            ))

            return {
                entityId: commentsBlock.entityId,
                response: response
            }
        },
        { condition: (block, api) => options.selectState?.(api.getState() as State).entities[getCommentsBlockId(block)]?.status !== "loading" }
    )

    const sendComment = createAsyncThunk(
        `${sliceName}/sendCommentStatus`, 
        async (data: {commentsBlock: CommentsBlock, text: string}, thunkAPI) => {
            let response: SuccessResponse<Comment, null, CommentContext, null, null> | null = null;
            switch (options.type) {
                case "chapter":
                    response = await chapterClientApi.addComment(data.commentsBlock.entityId as number, data.text)
                    break
                case "manga":
                    response = await mangaClientApi.addComment(data.commentsBlock.entityId as string, data.text)
                    break
                case "post":
                    response = await commentsClientApi.addComment("post", data.commentsBlock.entityId, data.text)
                    break
            }

            if (!response) throw new Error("Failed to fetch comments")

            const comment = response.data
            const commentContext = response.context

            if (!options.isCurrentContext || options.isCurrentContext(thunkAPI.getState() as State, data.commentsBlock)) {
                thunkAPI.dispatch(addThread({comment: comment}))
                thunkAPI.dispatch(addComment({data: comment, context: commentContext}))
            }

            return {
                entityId: data.commentsBlock.entityId,
                response: response
            }
        }
    )

    return {
        fetchComments,
        fetchCommentsPreview,
        sendComment
    }
}
