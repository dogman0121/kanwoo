import type { ChapterCreateFormSchema } from "../../forms/CreateChapterForm";
import type { ChapterUploadStatus } from "../../hooks/useChapterUploads";
import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { StudioTranslation } from "../../types/studio-translation.type";
import { Entity } from "@/lib/types/Entity.type";
import { TranslationContext } from "@/features/translations/types";
import { studioClientAPI } from "../../api/client.api";
import { openSnackbar } from "@/features/global/states/app/slice";
import { ApiError } from "@/lib/fetch/api-response.types";
import { TranslationUpdateInfoFormSchema } from "../../forms/UpdateTranslationInfoForm";

export interface StudioTranslationState {
    translation?: Entity<StudioTranslation, TranslationContext>,
    ui: {
        isNotFound: boolean,
        createChapterDialogOpen: boolean
    }
}

const initialState: StudioTranslationState = {
    ui: {
        isNotFound: false,
        createChapterDialogOpen: false
    }
}

type RootState = {
    studio: {translation: {page: StudioTranslationState}}
}

export function serializeCreateChapter(form: ChapterCreateFormSchema, uploads: Record<string, ChapterUploadStatus>) {
    return JSON.stringify({
        name: form.name.trim() || null,
        main_color: form.mainColor?.toUpperCase() || null,
        chapter: Number(form.chapter),
        privacy_id: Number(form.privacyId),
        extra_number: form.isExtra ? Number(form.extraNumber) : null,
        pages: form.pages.map(page => {
            const upload = uploads[page.uuid]
            if (upload?.state !== "ready" || !upload.dimensions) {
                throw new Error("Chapter page upload is incomplete")
            }
            const {width, height} = upload.dimensions
            return {uuid: page.uuid, width, height}
        }),
    })
}

export const createChapter = createAsyncThunk(
    "studioTranslation/createChapterStatus",
    async (data: {
        translationId: number,
        form: ChapterCreateFormSchema,
        uploads: Record<string, ChapterUploadStatus>,
        getIdempotencyKey: (body: string) => string,
    }, thunkAPI) => {
        const {translationId, form, uploads, getIdempotencyKey} = data

        try {
            const body = serializeCreateChapter(form, uploads)
            const idempotencyKey = getIdempotencyKey(body)
            const response = await studioClientAPI.createChapter(translationId, body, idempotencyKey)

            thunkAPI.dispatch(openSnackbar({type: 'success', message: "Глава добавлена успешно"}))

            return {
                response: response
            }
        } catch (e) {
            let errorMessage = "Неизвестная ошибка"
            if (e instanceof ApiError) {
                if (e.code == "already_exists") 
                    errorMessage = "Глава уже существует"
                if (e.code === "operation_in_progress")
                    errorMessage = "Запрос ещё выполняется. Повторите отправку."
                if (e.code === "chapter_page_not_uploaded")
                    errorMessage = "Страница отсутствует в хранилище. Удалите её и добавьте снова."
                if (e.code === "idempotency_key_expired")
                    errorMessage = "Срок повторной отправки истёк. Проверьте список глав."
            }
            thunkAPI.dispatch(openSnackbar({type: "error", message: `Произошла ошибка: ${errorMessage}`}))
            throw e
        }
    }
)

export const fetchTranslation = createAsyncThunk(
    "studioTranslation/fetchTranslationStatus",
    async (translationId: number, thunkAPI) => {
        const response = await studioClientAPI.getTranslation(translationId)

        return {
            translationId: translationId,
            response: response
        }
    }
)

export function prepareUpdateTranslationFormData(formData: TranslationUpdateInfoFormSchema) {
    return {
        name: formData.name,
        main_color: formData.mainColor?.toUpperCase() || null,
        privacy_id: formData.privacyId,
        default_reading_mode_id: formData.defaultReadingModeId
    }
}

export const updateTranslation = createAsyncThunk(
    "studioTranslation/updateTranslationStatus",
    async (data: {translationId: number, form: TranslationUpdateInfoFormSchema}, thunkAPI) => {
        const {translationId, form} = data

        const formData = prepareUpdateTranslationFormData(form)

        try {
            const response = await studioClientAPI.updateTranslation(translationId, formData)

            thunkAPI.dispatch(openSnackbar({type: 'success', message: "Перевод успешно обновлен"}))

            return {
                tranlationId: translationId,
                form: form,
                response: response
            }
        } catch (e) {
            let errorMessage = "Неизвестная ошибка"
            if (e instanceof ApiError) {
                if (e.code == "already_exists") 
                    errorMessage = "Перевод уже существует"
            }
            thunkAPI.dispatch(openSnackbar({type: "error", message: `Произошла ошибка: ${errorMessage}`}))
            throw e
        }
    }
)

export const studioProfileSlice = createSlice({
    name: "studioTranslation",
    initialState,
    reducers: {
        setStudioTranslation: (state, action) => {
            state.translation = action.payload
        },
        setCreateChapterDialogOpen: (state, action) => {
            state.ui.createChapterDialogOpen = action.payload
        },
        setIsNotFound: (state, action) => {
            state.ui.isNotFound = action.payload
        }
    },
    extraReducers: (builder) => (builder
        .addCase(fetchTranslation.fulfilled, (state, action) => {
            const {response} = action.payload

            if (!response.data){
                state.translation = undefined
                state.ui.isNotFound = true
                return
            }

            state.ui.isNotFound = false
            state.translation = {
                data: response.data 
            }
        })
        .addCase(fetchTranslation.rejected, (state, action) => {
            state.ui.isNotFound = true
        })
        .addCase(createChapter.fulfilled, (state, action) => {
            state.ui.createChapterDialogOpen = false
        })
        .addCase(updateTranslation.fulfilled, (state, action) => {
            const {response} = action.payload
            state.translation = {
                data: response.data,
            }
        })
    )
})

export const selectTranslation = (state: RootState) => {
    return state.studio.translation.page.translation?.data
}

export const selectTranslationContext = (state: RootState) => {
    return state.studio.translation.page.translation?.context
}

export const selectCreateChapterDialogOpen = (state: RootState) => {
    return state.studio.translation.page.ui.createChapterDialogOpen
}

export const selectIsNotFound = (state: RootState) => {
    return state.studio.translation.page.ui.isNotFound
}

export const { 
    setStudioTranslation,
    setCreateChapterDialogOpen,
    setIsNotFound
} = studioProfileSlice.actions

export default studioProfileSlice.reducer
