import { translationClientApi } from "@/lib/fetch/features/translation/client.api"
import { createAsyncThunk } from "@reduxjs/toolkit"

export const fetchTranslationChapters = createAsyncThunk(
    "reader/fetchTranslationChapters",
    async (translationId: number) => {
        const response = await translationClientApi.getChapters(translationId)
        return response.data
    }
)
