import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit"
import { translationsAdapter } from "./adapters"
import { ChapterEntity, initialState, TranslationBlock } from "./state"
import { mangaClientApi } from "@/lib/fetch/features/manga/client.api"
import { translationClientApi } from "@/lib/fetch/features/translation/client.api"
import { ApiError } from "@/lib/fetch/api-response.types"

export const fetchTranslations = createAsyncThunk(
    "manga_page_translation/fetchTranslationsState",
    async (mangaSlug: string, thunkAPI) => {
        try {
            const response = await mangaClientApi.getTranslations(mangaSlug)

            return {
                mangaId: mangaSlug,
                response: response
            }
        } catch (e) {
            if (e instanceof ApiError) {
                return thunkAPI.rejectWithValue(e.code)
            }

            throw e
        }
    }
)

export const fetchChapters = createAsyncThunk(
    "manga_page_translation/fetchChaptersState",
    async (translationId: number, thunkAPI) => {
        try {
            const response = await translationClientApi.getChapters(translationId)

            return {
                translationId,
                response
            }
        } catch (e) {
            if (e instanceof ApiError) {
                return thunkAPI.rejectWithValue(e.code)
            } 

            throw e
        }
    }
)

export const subscribeTranslation = createAsyncThunk(
    "manga_page_translation/subscribeTranslationState",
    async (translationId: number) => {

    }
)

export const translationSlice = createSlice({
    name: "manga_page_translation",
    initialState,
    reducers: {
        initializeTranslations: (state) => {
            state.loaded = false
            state.error = null
            state.currTranslationId = undefined
            translationsAdapter.removeAll(state)
        },
        setTranslations: translationsAdapter.setAll,
        setCurrTranslation: (state, action: PayloadAction<number>) => {
            state.currTranslationId = action.payload
        },
        reverseChapters: (state, action: PayloadAction<number>) => {
            const translation = state.entities[action.payload]
            if (translation) translation.reverse = !translation.reverse
        },
        setTranslationsLoadingError: (state, action: PayloadAction<"no_internet_error" | "api_error" | null>) => {
            state.error = action.payload
        }
    },
    extraReducers: (builder) => (builder.
        addCase(fetchTranslations.fulfilled, (state, action) => {
            const {response} = action.payload

            const translationsBlocks: TranslationBlock[] = response.data.map((t, idx) => ({
                translation: {
                    data: t,
                    context: response.context[idx]
                },
                loaded: false,
                error: null
            }))
            state.loaded = true
            state.error = null

            translationsAdapter.setAll(state, translationsBlocks)

            if (translationsBlocks.length > 0)
                state.currTranslationId = translationsBlocks[0].translation.data.id
        })
        .addCase(fetchTranslations.rejected, (state, action) => {
            state.loaded = true

            if (action.meta.rejectedWithValue) {
                state.error = "api_error"
            } else {
                state.error = "no_internet_error"
            }
        })
        .addCase(fetchChapters.fulfilled, (state, action) => {
            const {translationId, response} = action.payload

            const translation = state.entities[translationId]
            if (!translation) return

            const chaptersBlocks: ChapterEntity[] = response.data.map(c => ({
                data: c,
            }))

            translation.loaded = true
            translation.error = null
            translation.chapters = chaptersBlocks
        })
        .addCase(fetchChapters.rejected, (state, action) => {
            const translationId = action.meta.arg
            const translation = state.entities[translationId]
            if (!translation || translation.loaded) return

            if (action.meta.rejectedWithValue) {
                translation.error = "api_error"
            } else {
                translation.error = "no_internet_error"
            }
        })
    )
})

export const {
    initializeTranslations,
    setTranslations,
    setCurrTranslation,
    reverseChapters,
    setTranslationsLoadingError
} = translationSlice.actions

export default translationSlice.reducer
