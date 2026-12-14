export const AUTO_SCROLL_MIN_SPEED = 0.25
export const AUTO_SCROLL_MAX_SPEED = 2
export const AUTO_SCROLL_SPEED_STEP = 0.25

export interface ReadingSettings {
    aligment: "auto" | "vertical" | "horizontal",
    autoSave: boolean,
    pageNumbers: boolean,
    infinityChapter: boolean,
    dynamiLightEnabled: boolean,
    autoScrollSpeed: number
}

export interface ReadingSettingsState {
    settings: ReadingSettings,
    isHydrated: boolean
}
export const initialState: ReadingSettingsState = {
    settings: {
        aligment: "auto",
        autoSave: true,
        pageNumbers: false,
        infinityChapter: false,
        dynamiLightEnabled: true,
        autoScrollSpeed: 1
    },
    isHydrated: false
}

export type RootState = {
    reader: {settings: ReadingSettingsState}
}
