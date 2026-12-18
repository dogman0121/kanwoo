"use client"

import EditLayout from "@/components/edit/EditLayout"
import EditBody from "@/components/edit/EditBody"
import EditDrawer from "@/components/edit/EditDrawer"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { selectDeviceType } from "@/features/global/states/app/slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { Box, List, ListItemIcon, ListItemText, useMediaQuery, useTheme } from "@mui/material"
import { useEffect } from "react"
import { selectProfileSettingsDrawerOpen, setProfileSettingsDrawerOpen } from "@/features/profile-settings/states/navigation.slice"
import { profileSettingsNavigationId } from "@/features/profile-settings/components/ProfileSettingsMenuButton"
import EditDrawerContainer from "@/components/edit/EditDrawerContainer"
import EditSectionsLinkButton from "@/components/edit/EditSectionsLinkButton"
import { routes } from "@/constants/routes/main.routes"
import PersonRoundedIcon from '@mui/icons-material/PersonRounded';
import NotificationsRoundedIcon from '@mui/icons-material/NotificationsRounded';
import { usePathname } from "next/navigation"
import Link from "next/link"

const sections = [
    { href: routes.profileSettings.index, label: "Основное", icon: <PersonRoundedIcon /> },
    { href: routes.profileSettings.notifications, label: "Уведомления", icon: <NotificationsRoundedIcon /> },
]

export default function SettingsLayout({ children }: { children: React.ReactNode }) {
    const dispatch = useAppDispatch()
    const path = usePathname()

    const mobile = useAppSelector(selectDeviceType) === "mobile"

    const drawerOpen = useAppSelector(selectProfileSettingsDrawerOpen)
    const profile = useAppSelector(selectAuthProfile)
    useEffect(() => {
        return () => {
            dispatch(setProfileSettingsDrawerOpen(false))
        }
    }, [dispatch, profile?.id])

    const closeDrawer = () => dispatch(setProfileSettingsDrawerOpen(false))

    if (!profile)
        return <Box sx={{ p: 3 }}>
            {profile === null ? "Выберите профиль для редактирования" : "Загрузка…"}
        </Box>

    return (
        <EditLayout key={profile.id}>
            <EditDrawer
                variant={mobile ? "temporary" : "permanent"}
                open={mobile && drawerOpen}
                onClose={closeDrawer}
                hideCloseButton={!mobile}
            >
                <Box component="nav" id={profileSettingsNavigationId} aria-label="Настройки профиля">
                    <EditDrawerContainer>
                        <List>
                            {sections.map(({ href, label, icon }) => (
                                <EditSectionsLinkButton key={href} link={href} component={Link} selected={path === href}
                                    aria-current={path === href ? "page" : undefined}
                                    onClick={event => {
                                        if (!event.defaultPrevented && !event.ctrlKey && !event.metaKey && !event.shiftKey && !event.altKey) {
                                            mobile ? closeDrawer() : undefined
                                        }
                                    }}>
                                    <ListItemIcon>{icon}</ListItemIcon>
                                    <ListItemText primary={label} />
                                </EditSectionsLinkButton>
                            ))}
                        </List>
                    </EditDrawerContainer>
                </Box>
            </EditDrawer>
            <EditBody>
                {children}
            </EditBody>
        </EditLayout>
    )
}
