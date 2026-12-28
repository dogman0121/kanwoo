import { emptyFeed, type PostsRootState } from "./state"

export const selectPostsState = (state: PostsRootState) => state.posts.feed
export const selectPostById = (state: PostsRootState, id: number) => selectPostsState(state).entities[id]
export const selectPostBusy = (state: PostsRootState, id: number) => Boolean(selectPostsState(state).busy[id])
export const selectPostsFeed = (state: PostsRootState, key: string) => selectPostsState(state).feeds[key] ?? emptyFeed
export const selectPostPublishing = (state: PostsRootState) => selectPostsState(state).publishing
