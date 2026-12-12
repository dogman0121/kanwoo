"use client"

import { useState } from "react"
import {
    Box,
    Button,
    Divider,
    Menu,
    Typography
} from "@mui/material"
import NotificationsButton from "@/app/(default-layout)/_layouts/components/NotificationsButton"
import Link from "next/link"
import { routes, toHref } from "@/constants/routes/main.routes"
import { selectUnredNotificationsCount } from "@/features/auth/states/auth-profile/auth-profile.slice"
import { useAppSelector } from "@/lib/state/hooks"
import NotificationsList from "./NotificationsList"
import ReadAllNotificationsButton from "./ReadAllNotificationsButton"

export default function NotificationsMenu() {
    const count = useAppSelector(selectUnredNotificationsCount)
    const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null)

    return (
        <>
            <NotificationsButton
                count={count}
                aria-expanded={!!anchor}
                aria-controls={anchor ? "notifications-popover" : undefined}
                onClick={event => setAnchor(event.currentTarget)}
            />
            <Menu
                disableAutoFocusItem
                slotProps={{
                    list: {
                        component: "div",
                        sx: {
                            pb: 0
                        }
                    }
                }}
                id="notifications-popover"
                open={!!anchor}
                anchorEl={anchor}
                onClose={() => setAnchor(null)}
                anchorOrigin={{
                    vertical: "bottom",
                    horizontal: "right"
                }}
                transformOrigin={{
                    vertical: "top",
                    horizontal: "right"
                }}
            >
                <Box
                    sx={{
                        width: 380,
                        maxWidth: "calc(100vw - 32px)",
                        "& .MuiButton-root:not(.Mui-disabled)": {
                            color: "text.primary"
                        }
                    }}
                >
                    <Box
                        sx={{
                            px: 2,

                            display: "flex",
                            flexDirection: "row",
                            alignItems: "center",
                            justifyContent: "space-between"
                        }}
                    >
                        <Box></Box>
                        <Typography
                            component="h2"
                            align="center"
                            sx={{
                                fontWeight: 600
                            }}
                        >
                            Уведомления
                        </Typography>
                        <ReadAllNotificationsButton />
                    </Box>
                    <Divider sx={{ my: 1 }} />
                    <Box
                        sx={{
                            maxHeight: "60vh",
                            overflowY: "auto"
                        }}
                    >
                        <NotificationsList view="menu" />
                    </Box>
                    <Divider />
                    <Box>
                        <Button
                            component={Link}
                            href={toHref(routes.notifications.index)}
                            color="inherit"
                            variant="text"
                            fullWidth
                            onClick={() => setAnchor(null)}
                            sx={{
                                px: 2,
                                
                                bgcolor: 'none',
                                borderRadius: 0
                            }}
                        >
                            Показать все уведомления
                        </Button>
                    </Box>
                </Box>
            </Menu>
        </>
    )
}
