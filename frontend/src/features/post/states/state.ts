import type { Post, PostContext } from "@/types/post/post"
import type { CommentsState } from "@/lib/state/common/comments/state"

export type PostsFeed = {
    ids: number[],
    cursor: Record<string, unknown> | null,
    hasMore: boolean,
    status: "idle" | "loading" | "succeeded" | "failed",
    error: string | null,
    requestId?: string,
}
export const emptyFeed: PostsFeed = { ids: [], cursor: null, hasMore: true, status: "idle", error: null }

export type PostWithContext = { data: Post, context: PostContext }
export type PostsState = {
    entities: Record<number, PostWithContext>,
    feeds: Record<string, PostsFeed>,
    actorId: number | null,
    contextVersion: number,
    deletedPostIds: Record<number, true>,
    publishingRequestId: string | null,
    voteRequests: Record<number, string>,
}
export const initialState: PostsState = {
    entities: {}, feeds: {}, actorId: null, contextVersion: 0,
    deletedPostIds: {}, publishingRequestId: null, voteRequests: {},
}
export type PostsRootState = { posts: { feed: PostsState, comments: CommentsState } }
