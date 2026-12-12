import { AuthProfile } from "@/types/profile";
import { createSlice, PayloadAction } from "@reduxjs/toolkit";

export interface AuthProfileState {
    profile?: AuthProfile | null,
}

const initialState: AuthProfileState = {
    profile: undefined,
}

export const authProfileSlice = createSlice({
    name: "authProfile",
    initialState,
    reducers: {
        setUnreadNotificationsCount: (state, action: PayloadAction<number>) => {
            if (state.profile)
                state.profile.unread_notifications_count = action.payload
        },
        setAuthProfile: (state, action) => {
            state.profile = action.payload
        },
    }
})

export const { 
    setUnreadNotificationsCount,
    setAuthProfile,
} = authProfileSlice.actions

export type RootState = {
    auth: {authProfile: {profile: AuthProfileState}}
}

export const selectAuthProfile = (state: RootState) => state.auth.authProfile.profile.profile
export const selectUnredNotificationsCount = (state: RootState) => state.auth.authProfile.profile.profile?.unread_notifications_count

export default authProfileSlice.reducer
