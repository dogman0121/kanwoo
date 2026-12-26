import type { ReactNode } from "react"
import { Avatar } from "@mui/material"
import PersonRoundedIcon from "@mui/icons-material/PersonRounded"
import MenuBookRoundedIcon from "@mui/icons-material/MenuBookRounded"
import NotificationsRoundedIcon from "@mui/icons-material/NotificationsRounded"
import { routes, toHref } from "@/constants/routes/main.routes"
import {
    NotificationType,
    type NotificationDetailMap,
    type NotificationPayload,
} from "./types/notification.type"

export type NotificationPresentation = {
    title: string
    content?: ReactNode
    adornment: ReactNode
    href?: string
}

type NotificationDefinition<T extends NotificationType> = {
    title: string
    text?: (detail: NotificationDetailMap[T]) => string | undefined
    content?: (detail: NotificationDetailMap[T]) => ReactNode
    adornment?: (detail: NotificationDetailMap[T]) => ReactNode
    href?: (detail: NotificationDetailMap[T]) => string | undefined
}

type NotificationRenderer = (notification: NotificationPayload) => NotificationPresentation

const profileAdornment = () => <Avatar><PersonRoundedIcon /></Avatar>
const mangaAdornment = () => (
    <Avatar variant="rounded" sx={{ width: 40, height: 56, bgcolor: "secondary.main" }}>
        <MenuBookRoundedIcon />
    </Avatar>
)
const legacyMessage = (detail: Record<string, unknown>) =>
    typeof detail.message === "string" ? detail.message : undefined

const unknownPresentation: NotificationPresentation = {
    title: "Новое уведомление",
    adornment: <Avatar><NotificationsRoundedIcon /></Avatar>,
}

export function defineNotification<T extends NotificationType>(
    type: T,
    definition: NotificationDefinition<T>,
): NotificationRenderer {
    return notification => {
        if (notification.type_id !== type) return unknownPresentation

        // The API owns the detail shape. Keep the key/detail correlation at this boundary.
        const detail = notification.detail as NotificationDetailMap[T]
        return {
            title: definition.title,
            content: definition.content ? definition.content(detail) : definition.text?.(detail),
            adornment: definition.adornment?.(detail) ?? unknownPresentation.adornment,
            href: definition.href?.(detail),
        }
    }
}

export const notificationRegistry = {
    [NotificationType.ProfileSubscribed]: defineNotification(NotificationType.ProfileSubscribed, {
        title: "Новый подписчик",
        text: ({ subscriber }) => subscriber
            ? `${subscriber.name} подписался на ваш профиль.`
            : "Профиль подписчика удалён.",
        adornment: ({ subscriber }) => (
            <Avatar src={subscriber?.avatar ?? undefined} alt={subscriber?.name}>
                <PersonRoundedIcon />
            </Avatar>
        ),
        href: ({ subscriber }) => subscriber
            ? toHref(routes.profiles.item, { slug: subscriber.slug })
            : undefined,
    }),
    [NotificationType.CommentReplied]: defineNotification(NotificationType.CommentReplied, {
        title: "Ответ на комментарий",
        text: ({ reply }) => reply?.text ?? "Ответ удалён.",
        adornment: profileAdornment,
    }),
    [NotificationType.CommentLiked]: defineNotification(NotificationType.CommentLiked, {
        title: "Ваш комментарий понравился", text: legacyMessage, adornment: profileAdornment,
    }),
    [NotificationType.CommentDeleted]: defineNotification(NotificationType.CommentDeleted, {
        title: "Комментарий удалён", text: legacyMessage, adornment: profileAdornment,
    }),
    [NotificationType.TranslationChapterAdded]: defineNotification(NotificationType.TranslationChapterAdded, {
        title: "Добавлена новая глава", text: legacyMessage, adornment: mangaAdornment,
    }),
    [NotificationType.MangaModerated]: defineNotification(NotificationType.MangaModerated, {
        title: "Результат модерации манги", text: legacyMessage, adornment: mangaAdornment,
    }),
} satisfies Record<NotificationType, NotificationRenderer>

export function getNotificationPresentation(notification: NotificationPayload): NotificationPresentation {
    const render = notificationRegistry[notification.type_id as NotificationType]
    return render ? render(notification) : { ...unknownPresentation, content: legacyMessage(notification.detail) }
}
