import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { AUTO_SCROLL_MAX_SPEED, AUTO_SCROLL_MIN_SPEED, initialState, ReadingSettings } from "./state";

// function getReadingSettings() {
//     if (typeof window !== 'undefined') {
//         const readingSettingsJson = localStorage.getItem("reading_settings")

//         if (readingSettingsJson)
//             return JSON.parse(readingSettingsJson) as ReadingSettingsState

//         saveReadingSettings(initialState)
//         return initialState
//     }

//     return initialState
// }

function saveReadingSettings(settings: ReadingSettings) {
    localStorage.setItem("reading_settings", JSON.stringify(settings))
}

export const readingSettingsSlice = createSlice({
    name: "reader/reading_settings",
    initialState: initialState,
    reducers: {
        setAligment: (state, action) => {
            state.settings.aligment = action.payload
            saveReadingSettings(state.settings)
        },
        setAutoSave: (state, action) => {
            state.settings.autoSave = action.payload
            saveReadingSettings(state.settings)
        },
        setPageNumbers: (state, action) => {
            state.settings.pageNumbers = action.payload
            saveReadingSettings(state.settings)
        },
        setInfinityChapter: (state, action) => {
            state.settings.infinityChapter = action.payload
            saveReadingSettings(state.settings)
        },
        setDynamiLightEnabled: (state, action: PayloadAction<boolean>) => {
            state.settings.dynamiLightEnabled = action.payload
            saveReadingSettings(state.settings)
        },
        setAutoScrollSpeed: (state, action: PayloadAction<number>) => {
            if (!Number.isFinite(action.payload)) return

            state.settings.autoScrollSpeed = Math.min(AUTO_SCROLL_MAX_SPEED, Math.max(AUTO_SCROLL_MIN_SPEED, action.payload))
            saveReadingSettings(state.settings)
        },
        loadSettings: (state) => {
            try {
                const readingSettingsJson = localStorage.getItem("reading_settings")

                if (readingSettingsJson) {
                    const saved = JSON.parse(readingSettingsJson) as Partial<ReadingSettings>

                    state.settings = { ...initialState.settings, ...saved }
                    if (typeof state.settings.dynamiLightEnabled !== "boolean") {
                        state.settings.dynamiLightEnabled = initialState.settings.dynamiLightEnabled
                    }
                    
                    const speed = state.settings.autoScrollSpeed
                    if (!Number.isFinite(speed) || speed < AUTO_SCROLL_MIN_SPEED || speed > AUTO_SCROLL_MAX_SPEED) {
                        state.settings.autoScrollSpeed = initialState.settings.autoScrollSpeed
                    }
                }
                
                state.isHydrated = true
                saveReadingSettings(state.settings)
            } catch (e) {
                console.error(e)
            }

        }
    }
})

export const { 
    setAligment,
    setAutoSave,
    setInfinityChapter,
    setDynamiLightEnabled,
    setPageNumbers,
    setAutoScrollSpeed,
    loadSettings
} = readingSettingsSlice.actions

export default readingSettingsSlice.reducer
