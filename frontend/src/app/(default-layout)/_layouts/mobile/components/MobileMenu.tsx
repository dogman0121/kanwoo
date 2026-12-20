"use client"

import { useAppDispatch, useAppSelector } from "@/lib/state/hooks";
import { Avatar, Box, Chip, Drawer, DrawerProps, IconButton, ListItemButton, ListItemIcon, ListItemText, Paper, Stack, styled, Typography } from "@mui/material";
import SettingsRoundedIcon from "@mui/icons-material/SettingsRounded"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import Logout from "./Logout";
import ThemeSwitch from "../../../../_components/userMenu/ThemeSwitch";
import { selectAuthProfile } from "@/features/auth/states/auth-profile";
import { setAuthModalOpen } from "@/features/global/states/app/slice";
import Link from "next/link";
import { routes, toHref } from "@/constants/routes/main.routes";
import NotificationsRoundedIcon from '@mui/icons-material/NotificationsRounded';
import type { AuthProfile } from "@/types/profile";
import EastRoundedIcon from '@mui/icons-material/EastRounded';

const MenuCard = styled(Paper)({
    borderRadius: 16,
    overflow: "hidden",
    "& .MuiListItemButton-root": {
        minHeight: 48,
        paddingInline: 12,
    },
});

function ProfileWidget({ profile, onDismiss }: { profile: AuthProfile, onDismiss: () => void }) {
    return (
        <MenuCard variant="outlined">
            <ListItemButton
                component={Link}
                href={toHref(routes.profiles.item, { slug: profile.slug })}
                onNavigate={onDismiss}
                sx={{ gap: 2, py: 2 }}
            >
                <Avatar src={profile.avatar} sx={{ width: 48, height: 48 }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                    <Typography variant="h3" component="span" sx={{ display: "block" }} noWrap>
                        {profile.name}
                    </Typography>
                    <Typography variant="caption" color="text.secondary" sx={{ display: "block" }} noWrap>
                        @{profile.slug}
                    </Typography>
                </Box>
                <EastRoundedIcon color="action" fontSize="small" />
            </ListItemButton>
        </MenuCard>
    )
}

function AnonymousMobileMenu({ onDismiss }: { onDismiss: () => void }) {
    const dispatch = useAppDispatch()

    const handleOpenAuth = () => {
        onDismiss()
        dispatch(setAuthModalOpen(true))
    }

    return (
        <>
            <MenuCard variant="outlined">
                <ListItemButton
                    component="button"
                    type="button"
                    onClick={handleOpenAuth}
                    sx={{ width: "100%", gap: 1, py: 2 }}
                >
                    <Avatar sx={{ width: 48, height: 48, flexShrink: 0 }} />
                    <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="h3" component="span" sx={{ display: "block" }}>
                            Войти
                        </Typography>
                        <Typography variant="caption" color="text.secondary" sx={{ display: "block", overflowWrap: "anywhere" }}>
                            или зарегистрироваться
                        </Typography>
                    </Box>
                    <EastRoundedIcon color="action" fontSize="small" sx={{ flexShrink: 0 }} />
                </ListItemButton>
            </MenuCard>
            <MenuCard variant="outlined">
                <ThemeSwitch asButton />
            </MenuCard>
        </>
    )
}

function AuthorizedMobileMenu({ profile, onDismiss }: { profile: AuthProfile, onDismiss: () => void }) {
    const unreadCount = profile.unread_notifications_count;

    return (
        <>
            <ProfileWidget profile={profile} onDismiss={onDismiss} />
            <MenuCard variant="outlined">
                <ListItemButton component={Link} href={routes.notifications.index} onNavigate={onDismiss}>
                    <ListItemIcon>
                        <NotificationsRoundedIcon />
                    </ListItemIcon>
                    <ListItemText>Уведомления</ListItemText>
                    {unreadCount > 0 && (
                        <Chip
                            label={unreadCount > 99 ? "99+" : unreadCount}
                            aria-label={`Непрочитанных уведомлений: ${unreadCount}`}
                            size="small"
                            color="primary"
                            sx={{ mx: 1 }}
                        />
                    )}
                </ListItemButton>
            </MenuCard>
            <MenuCard variant="outlined">
                <ListItemButton component={Link} href={routes.settings.index} onNavigate={onDismiss}>
                    <ListItemIcon>
                        <SettingsRoundedIcon />
                    </ListItemIcon>
                    <ListItemText>Настройки аккаунта</ListItemText>
                </ListItemButton>
                <ThemeSwitch asButton />
            </MenuCard>
            <Logout asButton />
        </>
    )
}

export default function MobileMenu({ onDismiss, ...props }: Omit<DrawerProps, "onClose"> & { onDismiss: () => void }) {
    const authProfile = useAppSelector(selectAuthProfile)

    return (
        <Drawer
            {...props}
            anchor="right"
            onClose={onDismiss}
            sx={{
                "& > .MuiPaper-root": {
                    width: "80%",
                }
            }}
        >
            <Stack sx={{ minHeight: "100%", bgcolor: "background.default", px: 2, pt: 1, pb: "max(10px, env(safe-area-inset-bottom))" }}>
                <Stack direction="row" sx={{ justifyContent: "flex-end", mb: 1 }}>
                    <IconButton aria-label="Закрыть меню" onClick={onDismiss} sx={{ minWidth: 44, minHeight: 44 }}>
                        <CloseRoundedIcon />
                    </IconButton>
                </Stack>
                <Stack spacing={2}>
                    {authProfile
                        ? <AuthorizedMobileMenu profile={authProfile} onDismiss={onDismiss} />
                        : <AnonymousMobileMenu onDismiss={onDismiss} />}
                </Stack>
            </Stack>
        </Drawer>
    )
}
