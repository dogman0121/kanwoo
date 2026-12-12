"use client"

import DateListItem from "@/components/date-list/DateListItem"
import getPassedDateString from "@/lib/getPassedDateString"
import { Avatar, Box, Typography } from "@mui/material"
import PersonRoundedIcon from "@mui/icons-material/PersonRounded"
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded"
import NotificationsRoundedIcon from "@mui/icons-material/NotificationsRounded"
import type Notification from "@/features/notifications/types/notification.type"
import { NotificationType } from "@/features/notifications/types/notification.type"
import type { ReactNode } from "react"

const labels: Record<number, string> = {
    [NotificationType.ProfileSubscribed]: "Новый подписчик",
    [NotificationType.CommentLiked]: "Ваш комментарий понравился",
    [NotificationType.CommentReplied]: "Ответ на комментарий",
    [NotificationType.CommentDeleted]: "Комментарий удалён",
    [NotificationType.TranslationChapterAdded]: "Добавлена новая глава",
    [NotificationType.MangaModerated]: "Результат модерации манги",
}

// Composition shares the date-list layout while event families own their appearance.
type NotificationItemProps = {
    notification: Notification,
    endAdornment?: ReactNode
}

function NotificationItemLayout({ notification, adornment, endAdornment }: {
    notification: Notification,
    adornment: ReactNode,
    endAdornment?: ReactNode
}) {
    const message = typeof notification.detail.message === "string" ? notification.detail.message : undefined

    return (
        <DateListItem
            startAdornment={adornment}
            endAdornment={
                <>
                    {notification.read_at === null && (
                        <Box
                            component="span"
                            aria-label="Не прочитано"
                            sx={{
                                width: 8,
                                height: 8,
                                flexShrink: 0,
                                mr: 1,
                                borderRadius: "50%",
                                bgcolor: "primary.main"
                            }}
                        />
                    )}
                    {endAdornment}
                </>
            }
        >
            <Box
                sx={{
                    display: "flex",
                    alignItems: "baseline",
                    flexWrap: "wrap",
                    columnGap: 1,
                    rowGap: 0.5
                }}
            >
                <Typography
                    component="span"
                    sx={{
                        fontWeight: notification.read_at === null ? 600 : 400
                    }}
                >
                    {labels[notification.type_id] ?? "Новое уведомление"}
                </Typography>
                <Typography
                    variant="caption"
                    color="textSecondary"
                    component="span"
                >
                    <time dateTime={notification.created_at}>
                        {getPassedDateString(notification.created_at)}
                    </time>
                </Typography>
            </Box>
            {message && (
                <Typography
                    variant="body2"
                    sx={{
                        whiteSpace: "pre-wrap",
                        overflowWrap: "anywhere"
                    }}
                >
                    {message}
                </Typography>
            )}
        </DateListItem>
    )
}

export function ProfileNotificationItem({ notification, endAdornment }: NotificationItemProps) {
    return (
        <NotificationItemLayout
            notification={notification}
            endAdornment={endAdornment}
            adornment={
                <Avatar sx={{ bgcolor: "primary.main" }}>
                    <PersonRoundedIcon />
                </Avatar>
            }
        />
    )
}

export function MangaNotificationItem({ notification, endAdornment }: NotificationItemProps) {
    return (
        <NotificationItemLayout
            notification={notification}
            endAdornment={endAdornment}
            adornment={
                <Avatar
                    variant="rounded"
                    sx={{
                        width: 40,
                        height: 56,
                        bgcolor: "secondary.main"
                    }}
                >
                    <MenuBookRoundedIcon />
                </Avatar>
            }
        />
    )
}

export default function NotificationItem({ notification, endAdornment }: NotificationItemProps) {
    if (notification.type_id >= NotificationType.ProfileSubscribed && notification.type_id <= NotificationType.CommentDeleted)
        return (
            <ProfileNotificationItem
                notification={notification}
                endAdornment={endAdornment}
            />
        )

    if (notification.type_id === NotificationType.TranslationChapterAdded || notification.type_id === NotificationType.MangaModerated)
        return (
            <MangaNotificationItem
                notification={notification}
                endAdornment={endAdornment}
            />
        )

    return (
        <NotificationItemLayout
            notification={notification}
            endAdornment={endAdornment}
            adornment={
                <Avatar>
                    <NotificationsRoundedIcon />
                </Avatar>
            }
        />
    )
}
