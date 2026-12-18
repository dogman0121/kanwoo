"use client"
import NotificationsMenu from "@/features/notifications/components/NotificationsMenu";

import { 
    Avatar, 
    Box, 
    Button, 
    Divider, 
    IconButton, 
    ListItemIcon, 
    ListItemText, 
    Menu, 
    MenuItem, 
    SvgIcon, 
    Typography, 
    useTheme
} from "@mui/material"
import AddRoundedIcon from '@mui/icons-material/AddRounded';
import MenuBookRoundedIcon from '@mui/icons-material/MenuBookRounded';
import CollectionsBookmarkIcon from '@mui/icons-material/CollectionsBookmark';
import SwitchAccountRoundedIcon from '@mui/icons-material/SwitchAccountRounded';
import NotificationsRoundedIcon from '@mui/icons-material/NotificationsRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';
import SettingsRoundedIcon from '@mui/icons-material/SettingsRounded';
import ArrowForwardIosRoundedIcon from '@mui/icons-material/ArrowForwardIosRounded';
import ManageAccountRoundedIcon from "@mui/icons-material/ManageAccountsRounded"
import { RefObject, useState } from "react";
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks";
import { useRouter } from "next/navigation";
import { routes, toHref } from "@/constants/routes/main.routes";
import Logout from "../../mobile/components/Logout";
import ThemeSwitch from "../../../../_components/userMenu/ThemeSwitch";
import Link from "next/link";
import { selectAuthProfile } from "@/features/auth/states/auth-profile/auth-profile.slice";
import { setCreateCollectionDialogOpen } from "@/features/global/states/app/slice";
import { AuthProfile } from "@/types/profile";


function ContentCreatingButton() {
    const dispatch =  useAppDispatch()
    const router = useRouter()
    const theme = useTheme()
    
    const authProfile = useAppSelector(selectAuthProfile)

    const [createContentMenuAnchorEl, setCreateContentMenuAnchorEl] = useState<HTMLButtonElement | null>(null);
    
    const handleOpenCreateContentMenu = (event: React.MouseEvent<HTMLButtonElement>) => {
        setCreateContentMenuAnchorEl(event.currentTarget);
    };

    const handleCloseCreateContentMenu = () => {
        setCreateContentMenuAnchorEl(null);
    };

    const createContentMenuOpen = Boolean(createContentMenuAnchorEl);

    return (
        <>
            <Button
                variant="contained"
                color="secondary"
                startIcon={<AddRoundedIcon />}
                onClick={handleOpenCreateContentMenu}
                sx={[theme.applyStyles("light", {
                    backgroundColor: "background.paper",
                    "&:hover": {
                        backgroundColor: theme.palette.grey[200]
                    }
                })]}
            >
                Добавить
            </Button>
            <Menu 
                open={createContentMenuOpen}
                onClose={handleCloseCreateContentMenu}
                anchorEl={createContentMenuAnchorEl}
                anchorOrigin={{
                    vertical: 'bottom',
                    horizontal: 'right',
                }}
                transformOrigin={{
                    vertical: 'top',
                    horizontal: 'right',
                }}
            >
                <MenuItem
                    onClick={() => dispatch(setCreateCollectionDialogOpen(true))}
                >
                    <ListItemIcon>
                        <CollectionsBookmarkIcon/>
                    </ListItemIcon>
                    Коллекция
                </MenuItem>
                <MenuItem
                    onClick={() => router.push(
                        toHref(
                            routes.studio.profiles.manga, 
                            {slug: authProfile!.slug},
                            {createManga: "true"}
                        )
                    )}
                >
                    <ListItemIcon>
                        <MenuBookRoundedIcon />
                    </ListItemIcon>
                    Тайтл
                </MenuItem>
            </Menu>
        </>
    )
}

function Profile({profile}: {profile: AuthProfile}) {
    const theme = useTheme()

    return (
        <MenuItem
            component={Link}
            href={toHref(routes.profiles.item, {slug: profile.slug})}
            sx={{
                gap: theme.spacing(3)
            }}
        >
            <Avatar 
                src={profile.avatar}
                sx={{
                    width: "50px",
                    height: "50px"
                }}
            />
            <Box>
                <Typography variant="caption">Ваш профиль</Typography>
                <Box>
                    <Typography 
                        sx={{
                            fontWeight: 600,
                            fontSize: "16px"
                        }}
                    >
                        {profile.name}
                    </Typography>
                    <Typography>@{profile.slug}</Typography>
                </Box>
                
            </Box>
        </MenuItem>
    )
}

function UserMenu({
    profile,
    open,
    anchor,
    onClose
}: {
    profile: AuthProfile,
    open: boolean,
    anchor: HTMLElement | null
    onClose?: () => void
}) {
    return (
        <Menu 
            open={open}
            onClose={onClose}
            anchorEl={anchor}
            anchorOrigin={{
                vertical: 'bottom',
                horizontal: 'right',
            }}
            transformOrigin={{
                vertical: 'top',
                horizontal: 'right',
            }}
            sx={{
                "& .MuiPopover-paper": {
                    minWidth: "250px",
                }
            }}
        >
            <Profile 
                profile={profile}
            />
            <Divider sx={{my: 1}}/>
            <MenuItem
                component={Link}
                href={routes.notifications.index}
            >
                <ListItemIcon>
                    <NotificationsRoundedIcon />
                </ListItemIcon>
                <ListItemText>
                    Уведомления
                </ListItemText>
            </MenuItem>
            <MenuItem
                component={Link}
                href={routes.collections.index}
            >
                <ListItemIcon><CollectionsBookmarkIcon /></ListItemIcon>
                <ListItemText>Коллекции</ListItemText>
            </MenuItem>
            <MenuItem
                component={Link}
                href={routes.history.index}
            >
                <ListItemIcon>
                    <HistoryRoundedIcon />
                </ListItemIcon>
                <ListItemText>
                    История
                </ListItemText>
            </MenuItem>
            <MenuItem
                component={Link}
                href={toHref(routes.studio.profiles.item, {slug: profile.slug})}
            >
                <ListItemIcon>
                    <ManageAccountRoundedIcon />
                </ListItemIcon>
                <ListItemText>
                    Творческая студия
                </ListItemText>
            </MenuItem>
            <Divider sx={{my: 1}}/>
            <ThemeSwitch />
            <MenuItem
                LinkComponent={Link}
                href={routes.settings.index}
            >
                <ListItemIcon>
                    <SettingsRoundedIcon />
                </ListItemIcon>
                <ListItemText>
                    Настройки
                </ListItemText>
            </MenuItem>
            {/* <MenuItem>
                <ListItemIcon>
                    <SwitchAccountRoundedIcon />
                </ListItemIcon>
                <ListItemText>
                    Сменить аккаунт
                </ListItemText>
                <SvgIcon fontSize="small" color="inherit">
                    <ArrowForwardIosRoundedIcon />
                </SvgIcon>
            </MenuItem> */}
            <Divider sx={{my: 1}}/>
            <Logout />
        </Menu>
    )
}

function UserMenuButton() {
    const profile = useAppSelector(selectAuthProfile);

    const [profileMenuAnchorEl, setProfileMenuAnchorEl] = useState<HTMLElement | null>(null);
    
    const handleOpenProfileMenu = (event: React.MouseEvent<HTMLButtonElement>) => {
        setProfileMenuAnchorEl(event.currentTarget);
    };

    const handleCloseProfileMenu = () => {
        setProfileMenuAnchorEl(null);
    };

    const profileMenuOpen = Boolean(profileMenuAnchorEl);

    if (!profile)
        return null;

    return (
        <>
            <Box
                sx={{
                    mx: "10px"
                }}
            >
                <IconButton
                    sx={{
                        p: "0",
                    }}
                    onClick={handleOpenProfileMenu} 
                >
                    <Avatar
                        sx={{
                            cursor: "pointer"
                        }}
                        src={profile.avatar}
                    />
                </IconButton>
            </Box>
            <UserMenu
                profile={profile} 
                open={profileMenuOpen}
                anchor={profileMenuAnchorEl}
                onClose={handleCloseProfileMenu}
            />
        </>
    )
}

export default function AuthorizedUserNav() {
    return (
        <Box
            sx={{
                display: "flex",
                flexDirection: "row",
                columnGap: "10px",
                alignItems: "center"
            }}
        >
            <ContentCreatingButton />
            <NotificationsMenu />
            <UserMenuButton />
        </Box>
    )
}
