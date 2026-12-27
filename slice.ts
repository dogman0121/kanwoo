import { createAsyncThunk, createSlice } from "@reduxjs/toolkit"
import type { Post, PostContext } from "@/types/post/post"
import { postsClientApi } from "../api/client.api"
import { commentsClientApi } from "@/features/comment/api/client.api"
import { addComment, addCommentList, addReply } from "@/features/comment/states/comments/slice"
import { addThread, addThreadsList } from "@/features/comment/states/threads/slice"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { openSnackbar, setAuthSnackbarOpen } from "@/features/global/states/app/slice"

type Status = "idle" | "loading" | "succeeded" | "failed"
export type Feed = {
    ids: number[], cursor: Record<string, unknown> | null, hasMore: boolean,
    status: Status, error: string | null, requestId?: string,
}
export const emptyFeed: Feed = { ids: [], cursor: null, hasMore: true, status: "idle", error: null }
type PostBlock = { data: Post, context: PostContext }
export type PostsState = {
    entities: Record<number, PostBlock>, feeds: Record<string, Feed>,
    comments: Record<string, Feed>, busy: Record<number, boolean>,
    publishing: boolean,
}
const initialState: PostsState = { entities: {}, feeds: {}, comments: {}, busy: {}, publishing: false }
type State = { posts: PostsState }
type FeedArgs = { key: string, slug: string, more?: boolean }
type CommentsArgs = { key: string, postId: number, more?: boolean }

export const fetchPosts = createAsyncThunk("posts/fetch", async (args: FeedArgs, api) => {
    const feed = (api.getState() as State).posts.feeds[args.key]
    return postsClientApi.getProfilePosts(args.slug, args.more ? feed?.cursor : null)
}, { condition: (args, api) => (api.getState() as State).posts.feeds[args.key]?.status !== "loading" })

export const publishPost = createAsyncThunk("posts/publish", async (args: { key: string, text: string }) => {
    return postsClientApi.create(args.text)
}, { condition: (_args, api) => !(api.getState() as State).posts.publishing })

export const deletePost = createAsyncThunk("posts/delete", async (id: number, { dispatch }) => {
    try {
        await postsClientApi.remove(id)
        return id
    } catch (error) {
        dispatch(openSnackbar({ type: "error", message: "Не удалось удалить пост. Попробуйте ещё раз." }))
        throw error
    }
}, { condition: (id, api) => !(api.getState() as State).posts.busy[id] })

export const setPostVote = createAsyncThunk("posts/vote", async (args: { id: number, vote: -1 | 1 }, { dispatch, getState, rejectWithValue }) => {
    if (!selectAuthProfile(getState() as Parameters<typeof selectAuthProfile>[0])) {
        dispatch(setAuthSnackbarOpen(true))
        return rejectWithValue("Для использования данной функции необходимо авторизоваться.")
    }
    try {
        return await postsClientApi.setVote(args.id, args.vote)
    } catch (error) {
        dispatch(openSnackbar({ type: "error", message: "Не удалось изменить оценку. Попробуйте ещё раз." }))
        throw error
    }
}, { condition: (args, api) => !(api.getState() as State).posts.busy[args.id] })

export const fetchPostComments = createAsyncThunk("posts/comments", async (args: CommentsArgs, api) => {
    const feed = (api.getState() as State).posts.comments[args.key]
    const response = await commentsClientApi.getComments("post", args.postId, args.more ? feed?.cursor ?? undefined : undefined, 10)
    api.dispatch(addCommentList(response.data.map((comment, index) => ({ data: comment, context: response.context[index] }))))
    api.dispatch(addThreadsList({ comments: response.data }))
    return response
}, { condition: (args, api) => (api.getState() as State).posts.comments[args.key]?.status !== "loading" })

export const publishPostComment = createAsyncThunk("posts/comment", async (args: { key: string, postId: number, text: string }, api) => {
    const response = await commentsClientApi.addComment("post", args.postId, args.text)
    api.dispatch(addComment({ data: response.data, context: response.context }))
    api.dispatch(addThread({ comment: response.data }))
    return response
})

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
            feed.error = "Не удалось загрузить посты. Попробуйте ещё раз."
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
        .addCase(fetchPostComments.pending, (state, action) => {
            const feed = state.comments[action.meta.arg.key] ??= { ...emptyFeed, ids: [] }
            feed.status = "loading"
            feed.error = null
            feed.requestId = action.meta.requestId
        })
        .addCase(fetchPostComments.fulfilled, (state, action) => {
            const feed = state.comments[action.meta.arg.key]
            if (feed.requestId !== action.meta.requestId) return
            feed.ids = unique([...feed.ids, ...action.payload.data.map(comment => comment.id)]).sort((a, b) => b - a)
            feed.cursor = action.payload.pagination.cursor
            feed.hasMore = action.payload.pagination.has_more
            feed.status = "succeeded"
        })
        .addCase(fetchPostComments.rejected, (state, action) => {
            const feed = state.comments[action.meta.arg.key]
            if (!feed || feed.requestId !== action.meta.requestId) return
            feed.status = "failed"
            feed.error = "Не удалось загрузить комментарии."
        })
        .addCase(publishPostComment.fulfilled, (state, action) => {
            const feed = state.comments[action.meta.arg.key] ??= { ...emptyFeed, ids: [] }
            feed.ids = unique([action.payload.data.id, ...feed.ids])
            const post = state.entities[action.meta.arg.postId]
            if (post) post.data.comments_count += 1
        })
        .addCase(addReply.fulfilled, (state, action) => {
            const rootId = action.meta.arg.parentCommentId ?? action.meta.arg.comment.id
            const postIds = new Set(Object.entries(state.comments)
                .filter(([, feed]) => feed.ids.includes(rootId))
                .map(([key]) => Number(key.split(":")[0])))
            postIds.forEach(id => {
                if (state.entities[id]) state.entities[id].data.comments_count += 1
            })
        }),
})

export default postsSlice.reducer
