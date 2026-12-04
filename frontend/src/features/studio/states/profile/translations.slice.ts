import { createAsyncThunk, createEntityAdapter, createSlice } from "@reduxjs/toolkit";
import { openSnackbar } from "@/features/global/states/app/slice";
import { TranslationContext } from "@/features/translations/types";
import { ApiError } from "@/lib/fetch/api-response.types";
import { Entity } from "@/lib/types/Entity.type";
import { studioClientAPI } from "../../api/client.api";
import { convertFormToJSON, ProfileTranslationCreateFormSchema } from "../../forms/CreateProfileTranslationForm";
import { StudioTranslation } from "../../types/studio-translation.type";

type Translation = Entity<StudioTranslation, TranslationContext>

const translationAdapter = createEntityAdapter({
    selectId: (translation: Translation) => translation.data.id
})

const initialState = translationAdapter.getInitialState()

type RootState = {
    studio: {profile: {translations: typeof initialState}}
}

export const loadProfileTranslations = createAsyncThunk(
    "studioProfileTranslations/load",
    async (slug: string) => {
        const response = await studioClientAPI.getProfileTranslations(slug)

        return response.data.map((data, index) => ({
            data,
            context: response.context[index]
        }))
    }
)

export const createProfileTranslation = createAsyncThunk(
    "studioProfileTranslations/create",
    async ({profileSlug, form}: {profileSlug: string, form: ProfileTranslationCreateFormSchema}, {dispatch}) => {
        try {
            const response = await studioClientAPI.createProfileTranslation(profileSlug, convertFormToJSON(form))
            dispatch(openSnackbar({type: "success", message: "Перевод добавлен успешно"}))

            return {
                data: response.data,
                context: response.context
            }
        } catch (e) {
            let errorMessage = "неизвестная ошибка"
            if (e instanceof ApiError) {
                if (e.code == "already_exists") {
                    errorMessage = "перевод уже существует"
                }
            }
            dispatch(openSnackbar({
                type: "error",
                message: `При добавлении перепода произошла ошибка: ${errorMessage}`
            }))
            throw e
        }
    }
)

export const profileTranslationSlice = createSlice({
    name: "studioProfileTranslations",
    initialState,
    reducers: {},
    extraReducers: (builder) => {
        builder
            .addCase(loadProfileTranslations.fulfilled, (state, action) => {
                translationAdapter.setMany(state, action.payload)
            })
            .addCase(createProfileTranslation.fulfilled, (state, action) => {
                translationAdapter.addOne(state, action.payload)
            })
    }
})

export const {
    selectAll: selectTranslations
} = translationAdapter.getSelectors((state: RootState) => state.studio.profile.translations)

export default profileTranslationSlice.reducer
