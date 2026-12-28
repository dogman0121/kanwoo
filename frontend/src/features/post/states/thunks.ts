import { createAsyncThunk } from "@reduxjs/toolkit"
import { postsClientApi } from "../api/client.api"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { openSnackbar, setAuthSnackbarOpen } from "@/features/global/states/app/slice"
import type { PostsRootState } from "./state"
import { selectPostsState } from "./selectors"

type FeedArgs = { key: string, slug: string, more?: boolean }

export const fetchPosts = createAsyncThunk("posts/fetch", async (args: FeedArgs, api) => {
    const feed = selectPostsState(api.getState() as PostsRootState).feeds[args.key]
    try {
        return await postsClientApi.getProfilePosts(args.slug, args.more ? feed?.cursor : null)
    } catch (error) {
        api.dispatch(openSnackbar({ type: "error", message: "Не удалось загрузить посты. Попробуйте ещё раз." }))
        throw error
    }
}, { condition: (args, api) => selectPostsState(api.getState() as PostsRootState).feeds[args.key]?.status !== "loading" })

export const publishPost = createAsyncThunk("posts/publish", async (args: { key: string, text: string }) => {
    return postsClientApi.create(args.text)
}, { condition: (_args, api) => !selectPostsState(api.getState() as PostsRootState).publishing })

export const deletePost = createAsyncThunk("posts/delete", async (id: number, { dispatch }) => {
    try {
        await postsClientApi.remove(id)
        return id
    } catch (error) {
        dispatch(openSnackbar({ type: "error", message: "Не удалось удалить пост. Попробуйте ещё раз." }))
        throw error
    }
}, { condition: (id, api) => !selectPostsState(api.getState() as PostsRootState).busy[id] })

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
}, { condition: (args, api) => !selectPostsState(api.getState() as PostsRootState).busy[args.id] })

