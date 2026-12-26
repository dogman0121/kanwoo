import { Box, ListItemAvatar, ListItemButton } from "@mui/material"
import Link from "next/link"
import type { NotificationPayload } from "../types/notification.type"
import { getNotificationPresentation } from "../notification-registry"
import NotificationContent, { UnreadNotificationIndicator } from "./NotificationContent"

export default function NotificationMenuItem({ notification }: { notification: NotificationPayload }) {
    const { title, content, adornment, href } = getNotificationPresentation(notification)
    const children = (
        <>
            <ListItemAvatar sx={{ flexShrink: 0 }}>{adornment}</ListItemAvatar>
            <Box sx={{ flex: 1, minWidth: 0 }}>
                <NotificationContent notification={notification} title={title} content={content} />
            </Box>
            <UnreadNotificationIndicator notification={notification} />
        </>
    )

    return href ? (
        <ListItemButton component={Link} href={href}>
            {children}
        </ListItemButton>
    ) : (
        <ListItemButton>
            {children}
        </ListItemButton>
    )
}
