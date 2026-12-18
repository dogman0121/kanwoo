import { createSlice, type PayloadAction } from "@reduxjs/toolkit"

const profileSettingsNavigation = createSlice({
    name: "profileSettingsNavigation",
    initialState: { drawerOpen: false },
    reducers: {
        setProfileSettingsDrawerOpen(state, action: PayloadAction<boolean>) {
            state.drawerOpen = action.payload
        },
    },
})

export const { setProfileSettingsDrawerOpen } = profileSettingsNavigation.actions

export const selectProfileSettingsDrawerOpen = (state: { profileSettingsNavigation: { drawerOpen: boolean } }) =>
    state.profileSettingsNavigation.drawerOpen

export default profileSettingsNavigation.reducer
