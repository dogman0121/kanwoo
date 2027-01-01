import { createAsyncThunk, createEntityAdapter, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { homeClientAPI } from "../../api/client.api";
import { ApiError } from "@/lib/fetch/api-response.types";
import { openSnackbar } from "@/features/global/states/app/slice";
import { setAuthProfile } from "@/features/auth/states/auth-profile/auth-profile.slice";
import { progressClientAPI } from "@/features/progress/api/client.api";
import { receiveHomePosts } from "@/features/post/states/slice";
import type { PostsListBlock } from "../../types/hero";
import { HomeBlockData, HomeMapItem, HomeMapItemType, HomePageMap, ReadingProgressesBlock } from "../../types/hero";

export interface HomeBlockState {
    hash: string,
    type: HomeMapItem["type"],
    data?: HomeBlockData,
    status: "idle" | "loading" | "loaded" | "error",
    requestId?: string
}

const adapter = createEntityAdapter({
    selectId: (homeBlock: HomeBlockState) => homeBlock.hash
})

const initialState = adapter.getInitialState({ profileId: null as number | null })

type RootState = {
    homePage: {page: typeof initialState}
}

export const loadBlocks = createAsyncThunk<{ data: HomeBlockData[] }, string[], { state: RootState }>(
    "homePage/loadBlockStatus",
    async (blocks, { dispatch, getState, requestId }) => {
        try {
            const response = await homeClientAPI.getHomeBlocks(blocks)
            const entities = getState().homePage.page.entities
            blocks.forEach((hash, index) => {
                if (entities[hash]?.type === HomeMapItemType.POSTS_LIST && entities[hash]?.requestId === requestId) {
                    dispatch(receiveHomePosts((response.data[index] as PostsListBlock).data))
                }
            })
            return response
        } catch (e) {
            const entities = getState().homePage.page.entities
            if (blocks.some(hash => entities[hash]?.requestId === requestId)) {
                const errorMessage = e instanceof ApiError
                    ? "неизвестная ошибка. Попробуйте позже."
                    : "нет доступа к интернету. Проверьте связь и обновите страницу."
                dispatch(openSnackbar({type: 'error', message: `Произошла ошибка: ${errorMessage}`}))
            }
            throw e
        }
    },
    {
        condition: (blocks, { getState }) => {
            const entities = getState().homePage.page.entities
            return blocks.some(hash => entities[hash]?.status === "idle")
        }
    }
)

export const loadLastAddedChapters = createAsyncThunk(
    "homePage/loadLastAddedChapters",
    async (cursor: Record<string, unknown> | null, { dispatch }) => {
        try {
            return await homeClientAPI.getLastAddedChapters(cursor)
        } catch (error) {
            dispatch(openSnackbar({ type: "error", message: "Не удалось загрузить главы. Попробуйте позже." }))
            throw error
        }
    }
)

export const deleteReadingProgress = createAsyncThunk(
    "homePage/deleteReadingProgress",
    async ({ hash, progressId }: { hash: string, progressId: number }, { getState }) => {
        const requestId = (getState() as RootState).homePage.page.entities[hash]?.requestId
        await progressClientAPI.deleteProgress(progressId)
        return requestId
    }
)

export const homePageSlice = createSlice({
    name: "homePage",
    initialState,
    reducers: {
        initializeMap: (state, action: PayloadAction<{map: HomePageMap}>) => {
            const {map} = action.payload

            for (let mapItem of map) {
                adapter.addOne(state, {
                    hash: mapItem.hash,
                    type: mapItem.type,
                    status: "idle"
                })
            }
        }
    },
    extraReducers: (builder) => (builder
        .addCase(setAuthProfile, (state, action) => {
            const profileId = action.payload?.id ?? null
            if (state.profileId === profileId) return

            state.profileId = profileId
            for (const hash of state.ids) {
                const block = state.entities[hash]
                if (block.type !== HomeMapItemType.READING_PROGRESSES && block.type !== HomeMapItemType.POSTS_LIST) continue

                block.status = "idle"
                block.data = undefined
                block.requestId = undefined
            }
        })
        .addCase(loadBlocks.pending, (state, action) => {

            for (const hash of action.meta.arg) {
                
                const block = state.entities[hash]

                if (block?.status !== "idle") continue

                block.status = "loading"
                block.requestId = action.meta.requestId
            }
        })
        .addCase(loadBlocks.fulfilled, (state, action) => {
            for (const [index, hash] of action.meta.arg.entries()) {

                const block = state.entities[hash]
                if (block?.requestId !== action.meta.requestId) continue

                block.data = action.payload.data[index]
                block.status = "loaded"
            }
        })
        .addCase(loadBlocks.rejected, (state, action) => {
            for (const hash of action.meta.arg) {
                const block = state.entities[hash]
                if (block?.requestId === action.meta.requestId) block.status = "error"
            }
        })
        .addCase(deleteReadingProgress.fulfilled, (state, action) => {
            const { hash, progressId } = action.meta.arg
            const block = state.entities[hash]

            if (block?.type !== HomeMapItemType.READING_PROGRESSES || 
                block.requestId !== action.payload
            ) return

            const progressBlock = block.data as ReadingProgressesBlock | undefined

            if (!progressBlock) return

            progressBlock.data = progressBlock.data.filter(progress => progress.id !== progressId)
        })
    )
})

export const {
    initializeMap
} = homePageSlice.actions

export const {
    selectById: selectBlockByHash
} = adapter.getSelectors((state: RootState) => state.homePage.page)

export const selectBlockStatus = (state: RootState, hash: string) => {
    const block = selectBlockByHash(state, hash)

    if (!block) return null

    return block.status
}

export const selectBlocks = (state: RootState) => {
    return state.homePage.page.entities
}

export default homePageSlice.reducer
