"use client"

import type { ReactNode } from "react"
import DateListItem from "@/components/date-list/DateListItem"
import type { NotificationPayload } from "../types/notification.type"
import { getNotificationPresentation } from "../notification-registry"
import NotificationContent, { UnreadNotificationIndicator } from "./NotificationContent"

export default function NotificationItem({ notification, endAdornment }: {
    notification: NotificationPayload,
    endAdornment?: ReactNode,
}) {
    const { title, content, adornment, href } = getNotificationPresentation(notification)

    return (
        <DateListItem
            href={href}
            startAdornment={adornment}
            endAdornment={<><UnreadNotificationIndicator notification={notification} />{endAdornment}</>}
        >
            <NotificationContent notification={notification} title={title} content={content} />
        </DateListItem>
    )
}
