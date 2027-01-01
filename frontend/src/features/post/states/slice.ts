import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import { setAuthProfile } from "@/features/auth/states/auth-profile/auth-profile.slice"
import type { PostWithContext } from "./state"
import { emptyFeed, initialState } from "./state"
import { fetchPosts, publishPost, deletePost, setPostVote } from "./thunks"
import { sendComment } from "./comments/slice"

const unique = (postIds: number[]) => Array.from(new Set(postIds))

const postsSlice = createSlice({
    name: "posts", initialState,
    reducers: {
        receiveHomePosts: (state, action: PayloadAction<PostWithContext[]>) => {
            for (const post of action.payload) {
                if (!state.deletedPostIds[post.data.id]) state.entities[post.data.id] = post
            }
        },
    },
    extraReducers: builder => builder
        .addCase(setAuthProfile, (state, action) => {
            const actorId = action.payload?.id ?? null
            if (state.actorId === actorId) return
            state.actorId = actorId
            state.contextVersion += 1
            state.entities = {}
            state.feeds = {}
            state.publishingRequestId = null
            state.voteRequests = {}
        })
        .addCase(fetchPosts.pending, (state, action) => {
            const feed = state.feeds[action.meta.arg.key] ??= { ...emptyFeed, ids: [] }
            feed.status = "loading"
            feed.error = null
            feed.requestId = action.meta.requestId
        })
        .addCase(fetchPosts.fulfilled, (state, action) => {
            const feed = state.feeds[action.meta.arg.key]
            if (!feed || feed.requestId !== action.meta.requestId) return
            const postIds: number[] = []
            action.payload.data.forEach((post, index) => {
                if (state.deletedPostIds[post.id]) return
                state.entities[post.id] = { data: post, context: action.payload.context[index] }
                postIds.push(post.id)
            })
            feed.ids = unique(action.meta.arg.more ? [...feed.ids, ...postIds] : postIds)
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
        .addCase(publishPost.pending, (state, action) => { state.publishingRequestId = action.meta.requestId })
        .addCase(publishPost.rejected, (state, action) => {
            if (state.publishingRequestId === action.meta.requestId) state.publishingRequestId = null
        })
        .addCase(publishPost.fulfilled, (state, action) => {
            if (state.publishingRequestId !== action.meta.requestId) return
            state.publishingRequestId = null
            const post = action.payload.data
            state.entities[post.id] = { data: post, context: action.payload.context }
            const feed = state.feeds[action.meta.arg.key] ??= { ...emptyFeed, ids: [] }
            feed.ids = unique([post.id, ...feed.ids])
        })
        .addCase(deletePost.fulfilled, (state, action) => {
            const postId = action.payload
            state.deletedPostIds[postId] = true
            delete state.entities[postId]
            Object.values(state.feeds).forEach(feed => { feed.ids = feed.ids.filter(candidatePostId => candidatePostId !== postId) })
        })
        .addCase(setPostVote.pending, (state, action) => {
            state.voteRequests[action.meta.arg.postId] = action.meta.requestId
        })
        .addCase(setPostVote.rejected, (state, action) => {
            if (state.voteRequests[action.meta.arg.postId] === action.meta.requestId) {
                delete state.voteRequests[action.meta.arg.postId]
            }
        })
        .addCase(setPostVote.fulfilled, (state, action) => {
            const { postId } = action.meta.arg
            if (state.voteRequests[postId] !== action.meta.requestId) return
            delete state.voteRequests[postId]
            const post = state.entities[postId]
            if (post) {
                post.context = action.payload.context
                post.data.likes_count = action.payload.data.likes_count
                post.data.dislikes_count = action.payload.data.dislikes_count
            }
        })
        .addCase(sendComment.fulfilled, (state, action) => {
            const post = state.entities[Number(action.meta.arg.commentsBlock.entityId)]
            if (post) post.data.comments_count += 1
        }),
})

export const { receiveHomePosts } = postsSlice.actions
export default postsSlice.reducer
