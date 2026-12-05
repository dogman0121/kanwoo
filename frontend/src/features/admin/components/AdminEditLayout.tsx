"use client"

import type { ReactNode } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { AppBar, Avatar, Box, List, ListItemIcon, ListItemText, Toolbar } from "@mui/material"
import BookRoundedIcon from "@mui/icons-material/BookRounded"
import PeopleRoundedIcon from "@mui/icons-material/PeopleRounded"
import SiteLogo from "@/components/SiteLogo"
import EditBody from "@/components/edit/EditBody"
import EditDrawer from "@/components/edit/EditDrawer"
import EditLayout from "@/components/edit/EditLayout"
import EditSectionsLinkButton from "@/components/edit/EditSectionsLinkButton"
import { routes } from "@/constants/routes/main.routes"
import type { AuthProfile } from "@/types/profile"

export default function AdminEditLayout({ profile, children }: {
    profile: AuthProfile
    children: ReactNode
}) {
    const pathname = usePathname()
    const mangaPath = routes.admin.manga.index
    const onMangaPage = pathname === mangaPath
    const active = onMangaPage || pathname.startsWith(mangaPath + "/")
    return (
        <>
            <AppBar
                position="fixed"
                color="header"
                enableColorOnDark
                sx={theme => ({ zIndex: theme.zIndex.drawer + 1 })}
            >
                <Toolbar sx={{ justifyContent: "space-between", gap: 2 }}>
                    <Link href="/" aria-label="На главную Kanwoo" style={{ display: "flex", color: "inherit" }}>
                        <SiteLogo />
                    </Link>
                    <Avatar src={profile.avatar} alt={profile.name} />
                </Toolbar>
            </AppBar>
            <Toolbar />
            <EditLayout>
                <EditDrawer variant="permanent" drawerWidth={{ xs: 64, md: 280 }} hideCloseButton>
                    <Box component="nav" aria-label="Разделы админки" sx={{ px: { xs: 0.5, md: 2 }, py: 1 }}>
                        <List>
                            <EditSectionsLinkButton
                                link={routes.admin.profiles}
                                selected={pathname === routes.admin.profiles}
                                aria-label="Профили"
                                aria-current={pathname === routes.admin.profiles ? "page" : undefined}
                                sx={{ justifyContent: { xs: "center", md: "flex-start" }, px: { xs: 1, md: 2 } }}
                            >
                                <ListItemIcon sx={{ minWidth: { xs: 0, md: 56 } }}><PeopleRoundedIcon /></ListItemIcon>
                                <ListItemText primary="Профили" sx={{ display: { xs: "none", md: "block" } }} />
                            </EditSectionsLinkButton>
                            <EditSectionsLinkButton
                                link={mangaPath}
                                selected={active}
                                aria-label="Манга"
                                aria-current={onMangaPage ? "page" : active ? "location" : undefined}
                                sx={{ justifyContent: { xs: "center", md: "flex-start" }, px: { xs: 1, md: 2 } }}
                            >
                                <ListItemIcon sx={{ minWidth: { xs: 0, md: 56 } }}><BookRoundedIcon /></ListItemIcon>
                                <ListItemText primary="Манга" sx={{ display: { xs: "none", md: "block" } }} />
                            </EditSectionsLinkButton>
                        </List>
                    </Box>
                </EditDrawer>
                <EditBody>{children}</EditBody>
            </EditLayout>
        </>
    )
}
