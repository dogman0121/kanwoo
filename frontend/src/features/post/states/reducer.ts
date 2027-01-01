import { combineReducers, type UnknownAction } from "@reduxjs/toolkit"
import { addReply } from "@/features/comment/states/comments/slice"
import feed from "./slice"
import comments from "./comments/slice"
import type { PostsRootState } from "./state"

const combinedReducer = combineReducers({ feed, comments })

export default function postsReducer(state: PostsRootState["posts"] | undefined, action: UnknownAction) {
    const next = combinedReducer(state, action)
    if (!addReply.fulfilled.match(action)) return next

    const rootCommentId = action.meta.arg.parentCommentId ?? action.meta.arg.comment.id
    const postIds = new Set(Object.values(next.comments.entities)
        .filter(block => block.commentsIds.includes(rootCommentId))
        .map(block => Number(block.entityId)))
    const entities = { ...next.feed.entities }
    postIds.forEach(postId => {
        const post = entities[postId]
        if (post) entities[postId] = { ...post, data: { ...post.data, comments_count: post.data.comments_count + 1 } }
    })
    return { ...next, feed: { ...next.feed, entities } }
}
