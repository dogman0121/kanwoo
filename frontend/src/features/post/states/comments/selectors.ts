import { makeSelectors } from "@/lib/state/common/comments/selectors"
import type { PostsRootState } from "../state"
import { adapter } from "./adapter"

export const selectPostCommentsState = (state: PostsRootState) => state.posts.comments
export const { selectCommentsBlockById, selectCommentsBlocks } = makeSelectors(adapter, selectPostCommentsState)
export const getPostCommentsKey = (postId: number, actorId?: number) => `${postId}:${actorId ?? "guest"}`
