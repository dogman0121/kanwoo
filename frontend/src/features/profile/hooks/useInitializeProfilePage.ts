"use client"

import { useEffect } from "react"
import { Profile } from "@/types/profile"
import { ProfileContext } from "@/lib/fetch/features/profile/types"
import { useAppDispatch } from "@/lib/state/hooks"
import { initProfile } from "@/lib/state/features/profile-page/page/slice"

export interface ProfilePageProps {
    profile: Profile
    profileContext: ProfileContext
}

export function useInitializeProfilePage(profile: Profile, profileContext: ProfileContext) {
    const dispatch = useAppDispatch()

    useEffect(() => {
        dispatch(initProfile({ profile, profileContext }))
    }, [dispatch, profile, profileContext])
}
