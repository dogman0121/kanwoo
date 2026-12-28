import type { Post, PostContext } from "@/types/post/post"
import type { CommentsState } from "@/lib/state/common/comments/state"

export type Status = "idle" | "loading" | "succeeded" | "failed"
export type Feed = {
    ids: number[],
    cursor: Record<string, unknown> | null,
    hasMore: boolean,
    status: Status,
    error: string | null,
    requestId?: string,
}
export const emptyFeed: Feed = { ids: [], cursor: null, hasMore: true, status: "idle", error: null }

export type PostBlock = { data: Post, context: PostContext }
export type PostsState = {
    entities: Record<number, PostBlock>,
    feeds: Record<string, Feed>,
    busy: Record<number, boolean>,
    publishing: boolean,
}
export const initialState: PostsState = { entities: {}, feeds: {}, busy: {}, publishing: false }
export type PostsRootState = { posts: { feed: PostsState, comments: CommentsState } }
