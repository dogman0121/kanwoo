"use client"

import { Badge, IconButton, type IconButtonProps } from "@mui/material"
import NotificationsIcon from "@mui/icons-material/Notifications"
import Link from "next/link"

type NotificationsButtonProps = Pick<IconButtonProps, "onClick" | "aria-expanded" | "aria-controls"> & {
    count?: number
    href?: string
}

export default function NotificationsButton({ count, href, ...props }: NotificationsButtonProps) {
    const icon = (
        <Badge badgeContent={count} color="error">
            <NotificationsIcon sx={{ width: 22, height: 22 }} />
        </Badge>
    )

    return href ? (
        <IconButton component={Link} href={href} aria-label="Уведомления" {...props}>
            {icon}
        </IconButton>
    ) : (
        <IconButton aria-label="Уведомления" {...props}>
            {icon}
        </IconButton>
    )
}
