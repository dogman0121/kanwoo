import { emptyFeed, type PostsRootState } from "./state"

export const selectPostsFeedState = (state: PostsRootState) => state.posts.feed
export const selectPostById = (state: PostsRootState, postId: number) => selectPostsFeedState(state).entities[postId]
export const selectPostsFeed = (state: PostsRootState, key: string) => selectPostsFeedState(state).feeds[key] ?? emptyFeed
export const selectPostPublishing = (state: PostsRootState) => Boolean(selectPostsFeedState(state).publishingRequestId)
export const selectPostVoting = (state: PostsRootState, postId: number) => Boolean(selectPostsFeedState(state).voteRequests[postId])
