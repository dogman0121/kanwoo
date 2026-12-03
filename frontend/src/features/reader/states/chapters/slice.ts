import { mangaClientApi } from "@/lib/fetch/features/manga/client.api"
import { translationClientApi } from "@/lib/fetch/features/translation/client.api"
import type { Chapter } from "@/types/chapter"
import type { Translation } from "@/types/translation"
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit"

type CacheEntry<T> =
    | { status: "loading", requestId: string }
    | { status: "loaded", data: T[] }
    | { status: "error" }

type SubscriptionEntry =
    | { status: "loading", requestId: string, subscribed?: boolean }
    | { status: "loaded", subscribed: boolean }
    | { status: "error", subscribed?: boolean }

interface ReaderChaptersState {
    translationsByManga: Partial<Record<string, CacheEntry<Translation>>>
    chaptersByTranslation: Partial<Record<number, CacheEntry<Chapter>>>
    subscriptionsByTranslation: Partial<Record<number, SubscriptionEntry>>
}

type State = { reader: { chapters: ReaderChaptersState } }

const initialState: ReaderChaptersState = {
    translationsByManga: {},
    chaptersByTranslation: {},
    subscriptionsByTranslation: {}
}

export const selectReaderTranslations = (state: State, mangaSlug?: string) =>
    mangaSlug === undefined ? undefined : state.reader.chapters.translationsByManga[mangaSlug]

export const selectReaderTranslationChapters = (state: State, translationId: number) =>
    state.reader.chapters.chaptersByTranslation[translationId]

export const selectReaderSubscription = (state: State, translationId?: number) =>
    translationId === undefined ? undefined : state.reader.chapters.subscriptionsByTranslation[translationId]

export const updateReaderSubscription = createAsyncThunk<boolean, {
    translationId: number
    subscribed?: boolean
}, { state: State }>(
    "reader/chapters/updateSubscription",
    async ({ translationId, subscribed }) => {
        if (subscribed === undefined) return translationClientApi.getSubscription(translationId)

        await translationClientApi.setSubscription(translationId, subscribed)
        return subscribed
    },
    {
        condition: ({ translationId }, { getState }) =>
            selectReaderSubscription(getState(), translationId)?.status !== "loading"
    }
)

export const fetchReaderTranslations = createAsyncThunk<Translation[], string, { state: State }>(
    "reader/chapters/fetchTranslations",
    async mangaSlug => (await mangaClientApi.getTranslations(mangaSlug)).data,
    {
        condition: (mangaSlug, { getState }) => {
            const entry = selectReaderTranslations(getState(), mangaSlug)
            return entry?.status !== "loading" && entry?.status !== "loaded"
        }
    }
)

export const fetchTranslationChapters = createAsyncThunk<Chapter[], number, { state: State }>(
    "reader/chapters/fetchChapters",
    async translationId => (await translationClientApi.getChapters(translationId)).data,
    {
        condition: (translationId, { getState }) => {
            const entry = selectReaderTranslationChapters(getState(), translationId)
            return entry?.status !== "loading" && entry?.status !== "loaded"
        }
    }
)

const readerChaptersSlice = createSlice({
    name: "reader/chapters",
    initialState,
    reducers: {
        clearReaderChaptersCache: () => initialState
    },
    extraReducers: builder => builder
        .addCase(fetchReaderTranslations.pending, (state, { meta }) => {
            state.translationsByManga[meta.arg] = { status: "loading", requestId: meta.requestId }
        })
        .addCase(fetchReaderTranslations.fulfilled, (state, { meta, payload }) => {
            const entry = state.translationsByManga[meta.arg]
            if (entry?.status !== "loading" || entry.requestId !== meta.requestId) return

            state.translationsByManga[meta.arg] = { status: "loaded", data: payload }
        })
        .addCase(fetchReaderTranslations.rejected, (state, { meta }) => {
            const entry = state.translationsByManga[meta.arg]
            if (entry?.status !== "loading" || entry.requestId !== meta.requestId) return

            state.translationsByManga[meta.arg] = { status: "error" }
        })
        .addCase(fetchTranslationChapters.pending, (state, { meta }) => {
            state.chaptersByTranslation[meta.arg] = { status: "loading", requestId: meta.requestId }
        })
        .addCase(fetchTranslationChapters.fulfilled, (state, { meta, payload }) => {
            const entry = state.chaptersByTranslation[meta.arg]
            if (entry?.status !== "loading" || entry.requestId !== meta.requestId) return

            state.chaptersByTranslation[meta.arg] = { status: "loaded", data: payload }
        })
        .addCase(fetchTranslationChapters.rejected, (state, { meta }) => {
            const entry = state.chaptersByTranslation[meta.arg]
            if (entry?.status !== "loading" || entry.requestId !== meta.requestId) return

            state.chaptersByTranslation[meta.arg] = { status: "error" }
        })
        .addCase(updateReaderSubscription.pending, (state, { meta }) => {
            const { translationId } = meta.arg
            const subscribed = state.subscriptionsByTranslation[translationId]?.subscribed
            state.subscriptionsByTranslation[translationId] = { status: "loading", requestId: meta.requestId, subscribed }
        })
        .addCase(updateReaderSubscription.fulfilled, (state, { meta, payload }) => {
            const { translationId } = meta.arg
            const entry = state.subscriptionsByTranslation[translationId]
            if (entry?.status !== "loading" || entry.requestId !== meta.requestId) return

            state.subscriptionsByTranslation[translationId] = { status: "loaded", subscribed: payload }
        })
        .addCase(updateReaderSubscription.rejected, (state, { meta }) => {
            const { translationId } = meta.arg
            const entry = state.subscriptionsByTranslation[translationId]
            if (entry?.status !== "loading" || entry.requestId !== meta.requestId) return

            state.subscriptionsByTranslation[translationId] = { status: "error", subscribed: entry.subscribed }
        })
})

export const { clearReaderChaptersCache } = readerChaptersSlice.actions
export default readerChaptersSlice.reducer
