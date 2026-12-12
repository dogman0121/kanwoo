"use client"

import { Badge, IconButton, type IconButtonProps } from "@mui/material"
import NotificationsIcon from "@mui/icons-material/Notifications"
import Link from "next/link"

type NotificationsButtonProps = {
    count?: number
} & (
    | (IconButtonProps<"button"> & { href?: undefined })
    | (IconButtonProps<typeof Link> & { href: string })
)

export default function NotificationsButton({ count, ...props }: NotificationsButtonProps) {
    const icon = (
        <Badge badgeContent={count} color="error">
            <NotificationsIcon sx={{ width: 22, height: 22 }} />
        </Badge>
    )

    return typeof props.href === "string" ? (
        <IconButton
            component={Link}
            aria-label="Уведомления"
            {...props}
        >
            {icon}
        </IconButton>
    ) : (
        <IconButton aria-label="Уведомления" {...props}>
            {icon}
        </IconButton>
    )
}
