"use client"

import { useAppSelector } from "@/lib/state/hooks"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { selectDeviceType } from "@/features/global/states/app/slice"
import DesktopNotificationSettingsPage from "@/features/profile-settings/pages/DesktopNotificationSettingsPage"
import MobileNotificationSettingsPage from "@/features/profile-settings/pages/MobileNotificationSettingsPage"

export default function Page() {
    const profile = useAppSelector(selectAuthProfile)
    const mobile = useAppSelector(selectDeviceType) === "mobile"
    const NotificationSettingsPage = mobile ? MobileNotificationSettingsPage : DesktopNotificationSettingsPage

    return profile && <NotificationSettingsPage key={profile.id} id={profile.id} />
}
