import { createSlice, EntityAdapter, PayloadAction } from "@reduxjs/toolkit"
import { addComments, setComments, updatePagination } from "./utils"
import { CommentsOptions, makeThunks } from "./thunks"
import { CommentsBlock, getCommentsBlockId } from "./state"

export function makeSlice<State = unknown>(
    sliceName: string,
    adapter: EntityAdapter<CommentsBlock, string | number>,
    options: CommentsOptions<State>,
) {
    const { fetchCommentsPreview, fetchComments, sendComment } = makeThunks(sliceName, options)

    const commentsSlice = createSlice({
        name: sliceName,
        initialState: adapter.getInitialState(),
        reducers: {
            addBlock: (state, action: PayloadAction<number | string | Pick<CommentsBlock, "entityId" | "contextKey">>) => {
                const context = typeof action.payload === "object" ? action.payload : { entityId: action.payload }
                adapter.setOne(state, {
                    ...context,
                    commentsIds: [],
                    hasMore: true,
                    totalCount: 0,
                    limit: 10,
                    status: "idle",
                    error: null,
                })
            },
        },
        extraReducers: builder => builder
            .addCase(fetchCommentsPreview.pending, (state, action) => {
                const block = state.entities[action.meta.arg]
                if (!block) return
                block.status = "loading"
                block.error = null
                block.requestId = action.meta.requestId
            })
            .addCase(fetchCommentsPreview.fulfilled, (state, action) => {
                const { entityId, response } = action.payload
                const block = state.entities[entityId]
                if (!block || (block.requestId && block.requestId !== action.meta.requestId)) return
                setComments(state, entityId, response.data)
                updatePagination(state, entityId, response.pagination.has_more, response.pagination.limit, response.pagination.cursor)
                block.totalCount = response.metadata.total_count
                block.status = "succeeded"
            })
            .addCase(fetchCommentsPreview.rejected, (state, action) => {
                const block = state.entities[action.meta.arg]
                if (!block || block.requestId !== action.meta.requestId) return
                block.status = "failed"
                block.error = "Не удалось загрузить комментарии."
            })
            .addCase(fetchComments.pending, (state, action) => {
                const block = state.entities[getCommentsBlockId(action.meta.arg)]
                if (!block) return
                block.status = "loading"
                block.error = null
                block.requestId = action.meta.requestId
            })
            .addCase(fetchComments.fulfilled, (state, action) => {
                const { response } = action.payload
                const blockId = getCommentsBlockId(action.meta.arg)
                const block = state.entities[blockId]
                if (!block || block.requestId !== action.meta.requestId) return
                addComments(state, blockId, response.data)
                updatePagination(state, blockId, response.pagination.has_more, response.pagination.limit, response.pagination.cursor)
                block.status = "succeeded"
            })
            .addCase(fetchComments.rejected, (state, action) => {
                const block = state.entities[getCommentsBlockId(action.meta.arg)]
                if (!block || block.requestId !== action.meta.requestId) return
                block.status = "failed"
                block.error = "Не удалось загрузить комментарии."
            })
            .addCase(sendComment.fulfilled, (state, action) => {
                const block = state.entities[getCommentsBlockId(action.meta.arg.commentsBlock)]
                if (!block) return
                block.commentsIds = Array.from(new Set([action.payload.response.data.id, ...block.commentsIds]))
                block.totalCount += 1
            }),
    })

    return { slice: commentsSlice, thunks: { fetchComments, fetchCommentsPreview, sendComment } }
}
