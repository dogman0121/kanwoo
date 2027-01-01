import { createAsyncThunk } from "@reduxjs/toolkit"
import { postsClientApi } from "../api/client.api"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { openSnackbar, setAuthSnackbarOpen } from "@/features/global/states/app/slice"
import type { PostsRootState } from "./state"
import { selectPostsFeedState, selectPostPublishing, selectPostVoting } from "./selectors"

type State = PostsRootState & Parameters<typeof selectAuthProfile>[0]
const createPostsThunk = createAsyncThunk.withTypes<{ state: State }>()
type FeedArgs = { key: string, slug: string, more?: boolean }

export const fetchPosts = createPostsThunk("posts/fetch", async (args: FeedArgs, api) => {
    const { feeds, contextVersion } = selectPostsFeedState(api.getState())
    try {
        const response = await postsClientApi.getProfilePosts(args.slug, args.more ? feeds[args.key]?.cursor : null)
        if (selectPostsFeedState(api.getState()).contextVersion !== contextVersion) {
            return api.rejectWithValue("Posts context changed")
        }
        return response
    } catch (error) {
        if (selectPostsFeedState(api.getState()).contextVersion === contextVersion) {
            api.dispatch(openSnackbar({ type: "error", message: "Не удалось загрузить посты. Попробуйте ещё раз." }))
        }
        throw error
    }
}, { condition: (args, api) => selectPostsFeedState(api.getState()).feeds[args.key]?.status !== "loading" })

export const publishPost = createPostsThunk("posts/publish", async (args: { key: string, text: string }, api) => {
    const { contextVersion } = selectPostsFeedState(api.getState())
    const response = await postsClientApi.create(args.text)
    if (selectPostsFeedState(api.getState()).contextVersion !== contextVersion) {
        return api.rejectWithValue("Posts context changed")
    }
    return response
}, { condition: (_args, api) => !selectPostPublishing(api.getState()) })

export const deletePost = createPostsThunk("posts/delete", async (postId: number, { dispatch }) => {
    try {
        await postsClientApi.remove(postId)
        return postId
    } catch (error) {
        dispatch(openSnackbar({ type: "error", message: "Не удалось удалить пост. Попробуйте ещё раз." }))
        throw error
    }
})

export const setPostVote = createPostsThunk("posts/vote", async (args: { postId: number, vote: -1 | 1 }, api) => {
    if (!selectAuthProfile(api.getState())) {
        api.dispatch(setAuthSnackbarOpen(true))
        return api.rejectWithValue("Для использования данной функции необходимо авторизоваться.")
    }
    const { contextVersion } = selectPostsFeedState(api.getState())
    try {
        const response = await postsClientApi.setVote(args.postId, args.vote)
        if (selectPostsFeedState(api.getState()).contextVersion !== contextVersion) {
            return api.rejectWithValue("Posts context changed")
        }
        return response
    } catch (error) {
        if (selectPostsFeedState(api.getState()).contextVersion === contextVersion) {
            api.dispatch(openSnackbar({ type: "error", message: "Не удалось изменить оценку. Попробуйте ещё раз." }))
        }
        throw error
    }
}, { condition: (args, api) => !selectPostVoting(api.getState(), args.postId) })
