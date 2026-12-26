import { Box, Typography } from "@mui/material"
import type { ReactNode } from "react"
import getPassedDateString from "@/lib/getPassedDateString"
import type { NotificationPayload } from "../types/notification.type"

export default function NotificationContent({ notification, title, content }: {
    notification: NotificationPayload,
    title: string,
    content?: ReactNode,
}) {
    return (
        <>
            <Box sx={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: 1, rowGap: 0.5 }}>
                <Typography component="span" sx={{ fontWeight: notification.read_at === null ? 600 : 400 }}>
                    {title}
                </Typography>
                <Typography variant="caption" color="textSecondary" component="span">
                    <time dateTime={notification.created_at}>
                        {getPassedDateString(notification.created_at)}
                    </time>
                </Typography>
            </Box>
            {content != null && (
                <Typography component="div" variant="body2" sx={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}>
                    {content}
                </Typography>
            )}
        </>
    )
}

export function UnreadNotificationIndicator({ notification }: { notification: NotificationPayload }) {
    if (notification.read_at !== null) return null

    return <Box component="span" aria-label="Не прочитано" sx={{
        width: 8, height: 8, flexShrink: 0, mr: 1, borderRadius: "50%", bgcolor: "primary.main",
    }} />
}
