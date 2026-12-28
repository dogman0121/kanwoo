import { makeSlice } from "@/lib/state/common/comments/slice"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import type { PostsRootState } from "../state"
import { adapter } from "./adapter"
import { getPostCommentsKey, selectPostCommentsState } from "./selectors"

type State = PostsRootState & Parameters<typeof selectAuthProfile>[0]

const { slice, thunks } = makeSlice<State>("posts/comments", adapter, {
    type: "post",
    selectState: selectPostCommentsState,
    isCurrentContext: (state, block) => !block.contextKey
        || block.contextKey === getPostCommentsKey(Number(block.entityId), selectAuthProfile(state)?.id),
})

export const { addBlock } = slice.actions
export const { fetchComments, fetchCommentsPreview, sendComment } = thunks
export default slice.reducer
