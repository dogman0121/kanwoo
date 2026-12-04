import { selectDeviceType } from "@/features/global/states/app/slice";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import type { RootState as StoreState } from "@/lib/state/store";

export enum DrawersEnum {
    Chapters = "chapters",
    Comments = "comments"
}

interface ReaderUiState {
    navOpen: boolean,
    autoScrollEnabled: boolean,
    endOfChapterReached: boolean,
    readingSettingsOpen: boolean,
    openedDrawer: DrawersEnum | null,
    snackbar: { open: boolean; message: string }
}

const initialState: ReaderUiState = {
    navOpen: true,
    autoScrollEnabled: false,
    endOfChapterReached: false,
    readingSettingsOpen: false,
    openedDrawer: null,
    snackbar: { open: false, message: "" }
}

type RootState = {
    reader: {ui: ReaderUiState}
}

const readerUiSlice = createSlice({
    name: "reader/ui",
    initialState,
    reducers: {
        showReaderSnackbar: (state, action: PayloadAction<string>) => {
            state.snackbar = { open: true, message: action.payload }
        },
        closeReaderSnackbar: (state) => {
            state.snackbar.open = false
        },
        setNavOpen: (state, action: PayloadAction<boolean>) => {
            state.navOpen = action.payload
        },
        startAutoScroll: (state) => {
            if (state.openedDrawer !== null) return

            state.autoScrollEnabled = true
        },
        stopAutoScroll: (state) => {
            state.autoScrollEnabled = false
        },
        setEndOfChapterReached: (state, action) => {
            state.endOfChapterReached = action.payload
        },
        setReadingSettingsOpen: (state, action: PayloadAction<boolean>) => {
            state.readingSettingsOpen = action.payload
        },
        setCommentsPanelOpen: (state, action: PayloadAction<boolean>) => {
            if (action.payload || state.openedDrawer === DrawersEnum.Comments) {
                state.openedDrawer = action.payload ? DrawersEnum.Comments : null
            }
        },
        toggleCommentsPanelOpen: (state) => {
            state.openedDrawer = state.openedDrawer === DrawersEnum.Comments ? null : DrawersEnum.Comments
        },
        toggleChaptersPanelOpen: (state) => {
            state.openedDrawer = state.openedDrawer === DrawersEnum.Chapters ? null : DrawersEnum.Chapters
        },
        closeChaptersPanel: (state) => {
            if (state.openedDrawer === DrawersEnum.Chapters) state.openedDrawer = null
        },
        toggleNavOpen: (state) => {
            state.navOpen = !state.navOpen
        }
    }
})

export const {
    showReaderSnackbar,
    closeReaderSnackbar,
    setNavOpen,
    startAutoScroll,
    stopAutoScroll,
    setEndOfChapterReached,
    setReadingSettingsOpen,
    setCommentsPanelOpen,
    toggleNavOpen,
    toggleCommentsPanelOpen,
    toggleChaptersPanelOpen,
    closeChaptersPanel
} = readerUiSlice.actions

export const selectReaderSnackbar = (state: RootState) => state.reader.ui.snackbar
export const selectNavOpen = (state: RootState) => state.reader.ui.navOpen
export const selectAutoScrollEnabled = (state: RootState) => state.reader.ui.autoScrollEnabled
export const selectEndOfChapterReached = (state: RootState) => state.reader.ui.endOfChapterReached
export const selectReadingSettingsOpen = (state: RootState) => state.reader.ui.readingSettingsOpen
export const selectOpenedDrawer = (state: RootState) => state.reader.ui.openedDrawer
export const selectAutoScrollRunning = (state: RootState) =>
    selectAutoScrollEnabled(state) && !selectNavOpen(state) && selectOpenedDrawer(state) === null && !selectReadingSettingsOpen(state)
export const selectOffsetEnabled = (state: StoreState) => selectOpenedDrawer(state) !== null && selectDeviceType(state) === "desktop"

export default readerUiSlice.reducer
