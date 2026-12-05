import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit"
import { openSnackbar } from "@/features/global/states/app/slice"
import { ApiError, type PagePagination } from "@/lib/fetch/api-response.types"
import type AdminManga from "@/types/admin/manga/manga"
import { adminClientApi } from "../api/client.api"
import type { ModerationFilterType } from "../components/ModerationFiltersGroup"
import type { Entity } from "@/lib/types/Entity.type"
import prepareFileAction from "@/features/studio/lib/prepare-file-action"
import type { CreateMangaFormSchema } from "../forms/CreateMangaForm"

interface MangaFilters {
    term: string
    page: number
    moderation: ModerationFilterType
}

const initialState: {
    list: {
        filters: MangaFilters
        entity?: Entity<AdminManga[], null, null, PagePagination>
        loading?: boolean
        failed?: boolean
        requestId?: string
    }
    detail: { entity?: Entity<AdminManga>; failed?: boolean; requestId?: string }
    createDialogOpen: boolean
} = {
    list: { filters: { term: "", page: 1, moderation: { approved: false, rejected: false, waiting: false } } },
    detail: {},
    createDialogOpen: false,
}

type RootState = { adminManga: typeof initialState }

const createMangaThunk = createAsyncThunk.withTypes<{ state: RootState }>()

export function hasMoreManga(pagination?: PagePagination) {
    return !!pagination && pagination.per_page > 0 && pagination.page * pagination.per_page < pagination.total_count
}

function getMangaPage({ term, moderation }: MangaFilters, page: number) {
    const statuses: string[] = []
    if (moderation.approved) statuses.push("1")
    if (moderation.rejected) statuses.push("2")
    if (moderation.waiting) statuses.push("3")
    return adminClientApi.getMangaList(term.trim(), page, statuses)
}

export const loadMangaList = createMangaThunk("admin/manga/list", async (filters: MangaFilters | undefined, { dispatch, getState }) => {
    const current = filters ?? selectAdminMangaList(getState()).filters
    try {
        return await getMangaPage(current, filters?.page ?? 1)
    } catch (error) {
        dispatch(openSnackbar({ type: "error", message: "Не удалось загрузить список манги" }))
        throw error
    }
})

export const loadNextMangaPage = createMangaThunk("admin/manga/nextPage", async (_, { dispatch, getState }) => {
    const { filters, entity } = selectAdminMangaList(getState())
    try {
        return await getMangaPage(filters, (entity?.pagination?.page ?? 0) + 1)
    } catch (error) {
        dispatch(openSnackbar({ type: "error", message: "Не удалось загрузить следующую страницу манги" }))
        throw error
    }
}, {
    condition: (_, { getState }) => {
        const { loading, entity } = selectAdminMangaList(getState())
        return !loading && hasMoreManga(entity?.pagination)
    },
})

export const loadManga = createAsyncThunk("admin/manga/load", async (slug: string, { dispatch }) => {
    try {
        return await adminClientApi.getManga(slug)
    } catch (error) {
        dispatch(openSnackbar({ type: "error", message: "Не удалось загрузить мангу" }))
        throw error
    }
})

function prepareMangaFormData(values: CreateMangaFormSchema, editing = false) {
    const data = new FormData()

    data.set("name", values.name.trim())
    data.set("slug", values.slug)
    data.set("description", values.description)
    data.set("privacy", String(values.privacy))
    data.set("type", String(values.type))
    data.set("status", String(values.status))
    data.set("adult", String(values.adult))
    data.set("year", String(values.year ?? ""))
    data.set("name_translations", JSON.stringify(values.name_translations.map(({ lang_id, name }) => ({ lang: lang_id || null, name }))))

    for (const genre of values.genres) {
        data.append("genre", String(genre))
    }

    data.set("author", values.author ? String(values.author.id) : "")
    for (const field of ["poster", "background", "promo_name", "promo_logo", "promo_background"] as const) {
        const value = values[field]
        if (value instanceof File) data.set(field, value)
        if (editing) data.set(field + "_action", prepareFileAction(value))
    }

    return data
}

export const createManga = createAsyncThunk(
    "admin/manga/create", 
    async (values: CreateMangaFormSchema, { dispatch }
) => {
    try {
        const response = await adminClientApi.createManga(prepareMangaFormData(values))
        dispatch(openSnackbar({ type: "success", message: "Манга создана" }))
        return response
    } catch (error) {
        dispatch(openSnackbar({ type: "error", message: "Не удалось создать мангу" }))
        throw error
    }
})

export const saveManga = createAsyncThunk.withTypes<{ rejectValue: { slug?: string[] } }>()("admin/manga/save", async (
    { slug, values }: { slug: string; values: CreateMangaFormSchema },
    { dispatch, rejectWithValue },
) => {
    try {
        const body = prepareMangaFormData(values, true)
        const response = await adminClientApi.updateManga(slug, body)
        dispatch(openSnackbar({ type: "success", message: "Изменения сохранены" }))
        return response
    } catch (error) {
        dispatch(openSnackbar({ type: "error", message: "Не удалось сохранить мангу" }))
        if (error instanceof ApiError) return rejectWithValue(error.detail)
        throw error
    }
})

export const searchMangaAuthors = createAsyncThunk("admin/manga/authorSearch", async (query: string) => {
    return (await adminClientApi.getProfiles(query, 1)).data
})

export const moderateManga = createAsyncThunk("admin/manga/moderate", async (
    { slug, status, message }: { slug: string; status: number; message: string },
    { dispatch },
) => {
    try {
        const { data } = await adminClientApi.moderateManga(slug, status, message)
        dispatch(openSnackbar({ type: "success", message: "Статус модерации обновлён" }))
        return data
    } catch (error) {
        dispatch(openSnackbar({ type: "error", message: "Не удалось изменить статус модерации" }))
        throw error
    }
})

const mangaSlice = createSlice({
    name: "adminManga",
    initialState,
    reducers: {
        setCreateMangaDialogOpen: (state, { payload }: PayloadAction<boolean>) => {
            state.createDialogOpen = payload
        },
    },
    extraReducers: builder => builder
        .addCase(loadMangaList.pending, (state, { meta }) => {
            state.list.requestId = meta.requestId
            state.list.loading = true
            state.list.failed = false
            state.list.filters = meta.arg ?? { ...state.list.filters, page: 1 }
            state.list.entity = undefined
        })
        .addCase(loadMangaList.fulfilled, (state, { payload, meta }) => {
            if (state.list.requestId !== meta.requestId) return
            state.list.loading = false
            state.list.entity = payload
        })
        .addCase(loadMangaList.rejected, (state, { meta }) => {
            if (state.list.requestId !== meta.requestId) return
            state.list.loading = false
            state.list.failed = true
        })
        .addCase(loadNextMangaPage.pending, (state, { meta }) => {
            state.list.loading = true
            state.list.failed = false
        })
        .addCase(loadNextMangaPage.fulfilled, (state, { payload, meta }) => {
            if (state.list.requestId !== meta.requestId) return
            state.list.loading = false
            const items = new Map(state.list.entity?.data.map(item => [item.id, item]))
            payload.data.forEach(item => items.set(item.id, item))
            state.list.entity = { ...payload, data: [...items.values()] }
        })
        .addCase(loadNextMangaPage.rejected, (state, { meta }) => {
            if (state.list.requestId !== meta.requestId) return
            state.list.loading = false
            state.list.failed = true
        })
        .addCase(loadManga.pending, (state, { meta }) => {
            state.detail = { requestId: meta.requestId }
        })
        .addCase(loadManga.fulfilled, (state, { payload, meta }) => {
            if (state.detail.requestId === meta.requestId) state.detail = { entity: payload }
        })
        .addCase(loadManga.rejected, (state, { meta }) => {
            if (state.detail.requestId === meta.requestId) state.detail = { failed: true }
        })
        .addCase(createManga.fulfilled, (state) => {
            state.createDialogOpen = false
        })
        .addCase(saveManga.fulfilled, (state, { payload, meta }) => {
            const current = state.detail.entity?.data
            if (current && meta.arg.slug === current.slug) {
                state.detail.entity = payload
            }
        })
        .addCase(moderateManga.fulfilled, (state, { payload, meta }) => {
            const manga = state.detail.entity?.data
            if (manga?.slug !== meta.arg.slug) return
            manga.moderation_status = payload
            manga.moderation_history = [payload, ...(manga.moderation_history ?? []).filter(item => item.id !== payload.id)]
        }),
})

export const { setCreateMangaDialogOpen } = mangaSlice.actions
export const selectCreateMangaDialogOpen = (state: RootState) => state.adminManga.createDialogOpen
export const selectAdminMangaList = (state: RootState) => state.adminManga.list
export const selectAdminMangaDetail = (state: RootState) => state.adminManga.detail
export default mangaSlice.reducer
