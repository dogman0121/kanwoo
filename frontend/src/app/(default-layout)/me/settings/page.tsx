"use client"

import { useAppSelector } from "@/lib/state/hooks"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { selectDeviceType } from "@/features/global/states/app/slice"
import MobileProfileSettingsPage from "@/features/profile-settings/pages/MobileProfileSettingsPage"
import DesktopProfileSettingsPage from "@/features/profile-settings/pages/DesktopProfileSettingsPage"

export default function Page() {
    const profile = useAppSelector(selectAuthProfile)
    const mobile = useAppSelector(selectDeviceType) === "mobile"
    const ProfileSettingsPage = mobile ? MobileProfileSettingsPage : DesktopProfileSettingsPage

    return profile && <ProfileSettingsPage key={profile.id} profile={profile} />
}
