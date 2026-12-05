import { createAsyncThunk, createSlice } from "@reduxjs/toolkit"
import { openSnackbar } from "@/features/global/states/app/slice"
import { studioClientAPI } from "@/features/studio/api/client.api"
import prepareFileAction from "@/features/studio/lib/prepare-file-action"
import { profileClientApi } from "@/lib/fetch/features/profile/client.api"
import { ApiError, type PagePagination } from "@/lib/fetch/api-response.types"
import type { Profile } from "@/types/profile"
import { adminClientApi } from "../api/client.api"

export interface ProfileFormValues {
    avatar: File | string | null
    slug: string
    name: string
}

interface ProfilesState {
    items: Profile[]
    query: string
    pagination?: PagePagination
    loading: boolean
    failed: boolean
    requestId?: string
}

const initialState: ProfilesState = { items: [], query: "", loading: false, failed: false }
type State = { adminProfiles: ProfilesState }
const thunk = createAsyncThunk.withTypes<{ state: State }>()

export const hasMoreProfiles = (pagination?: PagePagination) =>
    !!pagination && pagination.per_page > 0 && pagination.page * pagination.per_page < pagination.total_count

export const loadProfiles = thunk("admin/profiles/list", async (
    { query, next = false }: { query: string; next?: boolean }, { getState, dispatch },
) => {
    try {
        const page = next ? (getState().adminProfiles.pagination?.page ?? 0) + 1 : 1
        return await adminClientApi.getProfiles(query.trim(), page)
    } catch (error) {
        dispatch(openSnackbar({ type: "error", message: "Не удалось загрузить профили" }))
        throw error
    }
}, {
    condition: ({ query, next }, { getState }) => {
        const state = getState().adminProfiles
        return !next || (!state.loading && query === state.query && hasMoreProfiles(state.pagination))
    },
})

export const checkProfileSlug = createAsyncThunk("admin/profiles/checkSlug", async (slug: string) =>
    (await profileClientApi.checkProfileSlug(slug)).data.available === true,
)

export const saveProfile = createAsyncThunk.withTypes<{ rejectValue: Record<string, string[]> }>()("admin/profiles/save", async (
    { values, profile }: { values: ProfileFormValues; profile?: Profile }, { dispatch, rejectWithValue },
) => {
    try {
        const body = new FormData()
        if (values.avatar instanceof File) body.set("avatar", values.avatar)
        if (profile) {
            // Studio updates replace these fields; preserve data outside this form.
            body.set("data", JSON.stringify({
                name: values.name.trim(), slug: values.slug,
                about: profile.about ?? "", links: profile.links ?? [],
                avatar: { action: prepareFileAction(values.avatar) },
            }))
        } else {
            body.set("name", values.name.trim())
            body.set("slug", values.slug)
        }
        const response = profile
            ? await studioClientAPI.updateProfileInfo(encodeURIComponent(profile.slug), body)
            : await adminClientApi.createProfile(body)
        dispatch(openSnackbar({ type: "success", message: profile ? "Изменения сохранены" : "Профиль создан" }))
        return response.data
    } catch (error) {
        dispatch(openSnackbar({ type: "error", message: "Не удалось сохранить профиль" }))
        if (error instanceof ApiError) return rejectWithValue(error.detail)
        throw error
    }
})

const profilesSlice = createSlice({
    name: "adminProfiles", initialState, reducers: {},
    extraReducers: builder => builder
        .addCase(loadProfiles.pending, (state, { meta }) => {
            state.requestId = meta.requestId
            state.loading = true
            state.failed = false
            state.query = meta.arg.query
            if (!meta.arg.next) {
                state.items = []
                state.pagination = undefined
            }
        })
        .addCase(loadProfiles.fulfilled, (state, { payload, meta }) => {
            if (state.requestId !== meta.requestId) return
            const items = new Map((meta.arg.next ? state.items : []).map(item => [item.id, item]))
            payload.data.forEach(item => items.set(item.id, item))
            state.items = [...items.values()]
            state.pagination = payload.pagination ?? undefined
            state.loading = false
        })
        .addCase(loadProfiles.rejected, (state, { meta }) => {
            if (state.requestId !== meta.requestId) return
            state.loading = false
            state.failed = true
        }),
})

export const selectAdminProfiles = (state: State) => state.adminProfiles
export default profilesSlice.reducer
