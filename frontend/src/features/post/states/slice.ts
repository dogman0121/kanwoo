import { createSlice } from "@reduxjs/toolkit"
import { emptyFeed, initialState } from "./state"
import { fetchPosts, publishPost, deletePost, setPostVote } from "./thunks"
import { sendComment } from "./comments/slice"

const unique = (ids: number[]) => Array.from(new Set(ids))

const postsSlice = createSlice({
    name: "posts", initialState, reducers: {},
    extraReducers: builder => builder
        .addCase(fetchPosts.pending, (state, action) => {
            const feed = state.feeds[action.meta.arg.key] ??= { ...emptyFeed, ids: [] }
            feed.status = "loading"
            feed.error = null
            feed.requestId = action.meta.requestId
        })
        .addCase(fetchPosts.fulfilled, (state, action) => {
            const feed = state.feeds[action.meta.arg.key]
            if (feed.requestId !== action.meta.requestId) return
            action.payload.data.forEach((post, index) => {
                state.entities[post.id] = { data: post, context: action.payload.context[index] }
            })
            const ids = action.payload.data.map(post => post.id)
            feed.ids = unique(action.meta.arg.more ? [...feed.ids, ...ids] : ids).sort((a, b) => b - a)
            feed.cursor = action.payload.pagination.cursor
            feed.hasMore = action.payload.pagination.has_more
            feed.status = "succeeded"
        })
        .addCase(fetchPosts.rejected, (state, action) => {
            const feed = state.feeds[action.meta.arg.key]
            if (!feed || feed.requestId !== action.meta.requestId) return
            feed.status = "failed"
            feed.error = action.error.message ?? "Ошибка загрузки постов"
        })
        .addCase(publishPost.pending, state => { state.publishing = true })
        .addCase(publishPost.rejected, state => { state.publishing = false })
        .addCase(publishPost.fulfilled, (state, action) => {
            state.publishing = false
            const post = action.payload.data
            state.entities[post.id] = { data: post, context: action.payload.context }
            const feed = state.feeds[action.meta.arg.key] ??= { ...emptyFeed, ids: [] }
            feed.ids = unique([post.id, ...feed.ids])
        })
        .addCase(deletePost.pending, (state, action) => { state.busy[action.meta.arg] = true })
        .addCase(deletePost.rejected, (state, action) => { state.busy[action.meta.arg] = false })
        .addCase(deletePost.fulfilled, (state, action) => {
            delete state.entities[action.payload]
            delete state.busy[action.payload]
            Object.values(state.feeds).forEach(feed => { feed.ids = feed.ids.filter(id => id !== action.payload) })
        })
        .addCase(setPostVote.pending, (state, action) => { state.busy[action.meta.arg.id] = true })
        .addCase(setPostVote.rejected, (state, action) => { state.busy[action.meta.arg.id] = false })
        .addCase(setPostVote.fulfilled, (state, action) => {
            state.busy[action.meta.arg.id] = false
            if (state.entities[action.payload.data.id]) {
                state.entities[action.payload.data.id] = { data: action.payload.data, context: action.payload.context }
            }
        })
        .addCase(sendComment.fulfilled, (state, action) => {
            const post = state.entities[Number(action.meta.arg.commentsBlock.entityId)]
            if (post) post.data.comments_count += 1
        }),
})

export default postsSlice.reducer
