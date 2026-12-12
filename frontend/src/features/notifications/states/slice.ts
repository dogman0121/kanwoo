import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit"
import type Notification from "@/features/notifications/types/notification.type"
import { notificationsClientAPI } from "../api/client.api"
import {
    setAuthProfile,
    setUnreadNotificationsCount
} from "@/features/auth/states/auth-profile/auth-profile.slice"
import { openSnackbar } from "@/features/global/states/app/slice"

export type NotificationView = "menu" | "page"

const emptyView = () => ({
    items: [] as Notification[],
    page: 0,
    requestedPage: 1,
    total: 0,
    loading: false,
    error: false
})

const initialState = {
    menu: emptyView(),
    page: emptyView(),
    reading: false,
    deleting: false,
    allSelected: false,
    selectedIDs: [] as number[]
}

type RootState = { notifications: typeof initialState }

export const loadNotifications = createAsyncThunk(
    "notifications/load",
    async ({ view, page = 1 }: { view: NotificationView, page?: number }) =>
        notificationsClientAPI.list(page, view === "menu" ? 5 : 20)
)

export const readAllNotifications = createAsyncThunk(
    "notifications/readAll",
    async (_: void, { dispatch }) => {
        try {
            await notificationsClientAPI.readAll()
        } catch (error) {
            dispatch(openSnackbar({
                type: "error",
                message: "Не удалось прочитать уведомления. Попробуйте ещё раз."
            }))
            throw error
        }

        dispatch(setUnreadNotificationsCount(0))
        dispatch(invalidateNotifications())
        await dispatch(loadNotifications({ view: "menu" }))
        await dispatch(loadNotifications({ view: "page" }))
    }
)

export const deleteNotifications = createAsyncThunk(
    "notifications/delete",
    async (_: void, { dispatch, getState }) => {
        const state = (getState() as RootState).notifications
        const mode = state.allSelected ? "all" : "selected"
        const ids = state.allSelected ? [] : state.selectedIDs

        try {
            await notificationsClientAPI.remove(mode, ids)
        } catch (error) {
            dispatch(openSnackbar({
                type: "error",
                message: "Не удалось удалить уведомления. Попробуйте ещё раз."
            }))
            throw error
        }

        // Reload from page one because deletion shifts the API's page offsets.
        dispatch(setUnreadNotificationsCount(0))
        dispatch(invalidateNotifications())
        await dispatch(loadNotifications({ view: "menu" }))
        await dispatch(loadNotifications({ view: "page" }))
    }
)

const slice = createSlice({
    name: "notifications",
    initialState,
    reducers: {
        invalidateNotifications: state => {
            state.menu = emptyView()
            state.page = emptyView()
            state.selectedIDs = []
            state.allSelected = false
        },
        setAllNotificationsSelected: (state, action: PayloadAction<boolean>) => {
            state.allSelected = action.payload
            state.selectedIDs = []
        },
        setNotificationSelected: (state, action: PayloadAction<{ id: number, selected: boolean }>) => {
            const { id, selected } = action.payload

            if (state.allSelected) {
                state.selectedIDs = state.page.items.map(item => item.id)
                state.allSelected = false
            }

            state.selectedIDs = state.selectedIDs.filter(selectedID => selectedID !== id)

            if (selected)
                state.selectedIDs.push(id)
        }
    },
    extraReducers: builder => builder
        .addCase(setAuthProfile, () => initialState)
        .addCase(loadNotifications.pending, (state, action) => {
            const view = state[action.meta.arg.view]
            view.loading = true
            view.requestedPage = action.meta.arg.page ?? 1
            view.error = false
        })
        .addCase(loadNotifications.fulfilled, (state, action) => {
            const view = state[action.meta.arg.view]
            const { data, pagination } = action.payload

            view.items = pagination.page === 1 ? data : Array.from(
                new Map([...view.items, ...data].map(item => [item.id, item])).values()
            )

            view.page = pagination.page
            view.total = pagination.total_count
            view.loading = false
        })
        .addCase(loadNotifications.rejected, (state, action) => {
            const view = state[action.meta.arg.view]
            view.loading = false
            view.error = true
        })
        .addCase(readAllNotifications.pending, state => {
            state.reading = true
        })
        .addCase(readAllNotifications.fulfilled, state => {
            state.reading = false
        })
        .addCase(readAllNotifications.rejected, state => {
            state.reading = false
        })
        .addCase(deleteNotifications.pending, state => {
            state.deleting = true
        })
        .addCase(deleteNotifications.fulfilled, state => {
            state.deleting = false
        })
        .addCase(deleteNotifications.rejected, state => {
            state.deleting = false
        })
})

export const selectNotificationsView = (state: RootState, view: NotificationView) => state.notifications[view]
export const selectNotificationsPageItems = (state: RootState) => state.notifications.page.items
export const selectIsAllNotificationsSelected = (state: RootState) => state.notifications.allSelected
export const selectSelectedNotificationIDs = (state: RootState) => state.notifications.selectedIDs
export const selectNotificationsReading = (state: RootState) => state.notifications.reading
export const selectNotificationsDeleting = (state: RootState) => state.notifications.deleting

export const selectDeleteNotificationsDisabled = (state: RootState) => {
    const notifications = state.notifications
    return notifications.page.loading || notifications.deleting || notifications.reading ||
        !notifications.page.items.length || (!notifications.allSelected && !notifications.selectedIDs.length)
}

export const {
    invalidateNotifications,
    setAllNotificationsSelected,
    setNotificationSelected
} = slice.actions

export default slice.reducer
