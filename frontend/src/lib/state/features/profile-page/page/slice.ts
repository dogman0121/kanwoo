import { createSlice, PayloadAction } from "@reduxjs/toolkit";
import { initialState, ProfilePageState } from "./state";
import { Profile } from "@/types/profile";
import { ProfileContext } from "@/lib/fetch/features/profile/types";

export const profilePageSlice = createSlice({
    name: "profile_page",
    initialState,
    reducers: {
        initProfile: (state: ProfilePageState, action: PayloadAction<{profile: Profile, profileContext: ProfileContext}>) => {
            state.profile = action.payload.profile
            state.profileContext = action.payload.profileContext
        },
        setSection: (state: ProfilePageState, action: PayloadAction<"posts" | "collections">) => {
            state.ui.section = action.payload
        },
        setInfoModalOpen: (state: ProfilePageState, action: PayloadAction<boolean>) => {
            state.ui.infoModalOpen = action.payload
        }
    }
})

export const { initProfile, setSection, setInfoModalOpen } = profilePageSlice.actions

export default profilePageSlice.reducer
