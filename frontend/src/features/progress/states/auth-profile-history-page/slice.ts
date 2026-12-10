import { ReadingProgress, ReadingProgressContext } from "@/types/reading-progress"
import { createAsyncThunk, createEntityAdapter, createSelector, createSlice, PayloadAction } from "@reduxjs/toolkit"
import { progressClientAPI } from "../../api/client.api"
import { openSnackbar } from "@/features/global/states/app/slice"

type Progress = { progress: ReadingProgress, progressContext: ReadingProgressContext }

const progressesAdapter = createEntityAdapter({ selectId: (entry: Progress) => entry.progress.id })
const initialState = progressesAdapter.getInitialState({
    progresses: {} as Record<string, number[]>,
    progressDates: [] as string[],
    selectedProgresses: {} as Record<number, boolean>,
    hasMore: true,
    cursor: undefined as Record<string, unknown> | undefined,
    loading: false,
    deleting: false,
    loadRequestID: undefined as string | undefined,
    deleteRequestID: undefined as string | undefined,
    loadError: false,
    ui: { allSelected: false }
})
type RootState = { authProfileHistoryPage: typeof initialState }

export const loadHistory = createAsyncThunk(
    "history_page/loadHistory",
    async (cursor: Record<string, unknown> | undefined, { dispatch, getState, requestId, signal }) => {
        try {
            return await progressClientAPI.getHistory(cursor)
        } catch (error) {
            if (!signal.aborted && (getState() as RootState).authProfileHistoryPage.loadRequestID === requestId) {
                dispatch(openSnackbar({ type: "error", message: "Не удалось загрузить историю. Попробуйте ещё раз." }))
            }
            throw error
        }
    },
    {
        condition: (_cursor, { getState }) => {
            const state = (getState() as RootState).authProfileHistoryPage
            return !state.loading && !state.deleting && state.hasMore
        }
    }
)

export const deleteHistory = createAsyncThunk(
    "history_page/deleteHistory",
    async (_: void, { dispatch, getState, requestId, signal }) => {
        const state = (getState() as RootState).authProfileHistoryPage
        const mode = state.ui.allSelected ? "all" : "selected"
        const ids = mode === "all" ? [] : Object.keys(state.selectedProgresses).map(Number)
        try {
            await progressClientAPI.deleteHistory(mode, ids)
            return { mode, ids }
        } catch (error) {
            if (!signal.aborted && (getState() as RootState).authProfileHistoryPage.deleteRequestID === requestId) {
                dispatch(openSnackbar({ type: "error", message: "Не удалось удалить историю. Попробуйте ещё раз." }))
            }
            throw error
        }
    },
    { condition: (_, { getState }) => !selectDeleteDisabled(getState() as RootState) }
)

const historyPageSlice = createSlice({
    name: "history_page",
    initialState,
    reducers: {
        initializeHistoryPage: () => initialState,
        setAllSelected: (state, action: PayloadAction<boolean>) => {
            if (state.deleting) return
            state.ui.allSelected = action.payload
            state.selectedProgresses = {}
        },
        setProgressSelected: (state, action: PayloadAction<{ progressID: number, selected: boolean }>) => {
            if (state.deleting) return
            const { progressID, selected } = action.payload
            if (!state.entities[progressID]) return
            // Leaving the global selection keeps the other loaded entries selected.
            if (state.ui.allSelected) {
                state.selectedProgresses = Object.fromEntries(state.ids.map(id => [id, true]))
                state.ui.allSelected = false
            }
            if (selected) state.selectedProgresses[progressID] = true
            else delete state.selectedProgresses[progressID]
        }
    },
    extraReducers: builder => builder
        .addCase(loadHistory.pending, (state, action) => {
            state.loading = true
            state.loadError = false
            state.loadRequestID = action.meta.requestId
        })
        .addCase(loadHistory.fulfilled, (state, action) => {
            if (state.loadRequestID !== action.meta.requestId) return
            state.loading = false
            state.loadRequestID = undefined
            action.payload.data.forEach((progress, index) => {
                const date = progress.created_at.split("T")[0]
                if (!state.progresses[date]) {
                    state.progressDates.push(date)
                    state.progresses[date] = []
                }
                if (!state.progresses[date].includes(progress.id)) state.progresses[date].push(progress.id)
                progressesAdapter.setOne(state, { progress, progressContext: action.payload.context[index] })
            })
            state.hasMore = action.payload.pagination.has_more
            state.cursor = action.payload.pagination.cursor
        })
        .addCase(loadHistory.rejected, (state, action) => {
            if (state.loadRequestID !== action.meta.requestId) return
            state.loading = false
            state.loadRequestID = undefined
            state.loadError = true
        })
        .addCase(deleteHistory.pending, (state, action) => {
            state.deleting = true
            state.deleteRequestID = action.meta.requestId
        })
        .addCase(deleteHistory.fulfilled, (state, action) => {
            if (state.deleteRequestID !== action.meta.requestId) return
            const { mode, ids } = action.payload
            if (mode === "all") {
                progressesAdapter.removeAll(state)
                state.progressDates = []
                state.progresses = {}
                state.cursor = undefined
                state.hasMore = false
            } else {
                progressesAdapter.removeMany(state, ids)
                for (const date of state.progressDates) {
                    state.progresses[date] = state.progresses[date].filter(id => !ids.includes(id))
                    if (!state.progresses[date].length) delete state.progresses[date]
                }
                state.progressDates = state.progressDates.filter(date => date in state.progresses)
            }
            state.selectedProgresses = {}
            state.ui.allSelected = false
            state.deleting = false
            state.deleteRequestID = undefined
        })
        .addCase(deleteHistory.rejected, (state, action) => {
            if (state.deleteRequestID !== action.meta.requestId) return
            state.deleting = false
            state.deleteRequestID = undefined
        })
})

export const { selectById: selectProgressByID } = progressesAdapter.getSelectors((state: RootState) => state.authProfileHistoryPage)
export const selectDates = (state: RootState) => state.authProfileHistoryPage.progressDates
export const selectDateHistory = createSelector(
    [(state: RootState) => state.authProfileHistoryPage, (_state: RootState, date: string) => date],
    (state, date) => (state.progresses[date] ?? []).map(id => state.entities[id])
)
export const selectIsAllSelected = (state: RootState) => state.authProfileHistoryPage.ui.allSelected
export const selectIsProgressSelected = (state: RootState, id: number) => (
    selectIsAllSelected(state) || !!state.authProfileHistoryPage.selectedProgresses[id]
)
export const selectProgressesIDs = (state: RootState) => state.authProfileHistoryPage.ids
export const selectHasMore = (state: RootState) => state.authProfileHistoryPage.hasMore
export const selectCursor = (state: RootState) => state.authProfileHistoryPage.cursor
export const selectHistoryLoading = (state: RootState) => state.authProfileHistoryPage.loading
export const selectHistoryDeleting = (state: RootState) => state.authProfileHistoryPage.deleting
export const selectHistoryLoadError = (state: RootState) => state.authProfileHistoryPage.loadError
export const selectDeleteDisabled = (state: RootState) => {
    const history = state.authProfileHistoryPage
    return history.loading || history.deleting || !history.ids.length ||
        (!history.ui.allSelected && !Object.keys(history.selectedProgresses).length)
}
export const { setAllSelected, setProgressSelected, initializeHistoryPage } = historyPageSlice.actions
export default historyPageSlice.reducer
