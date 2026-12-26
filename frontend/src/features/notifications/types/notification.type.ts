/** Wire format of NotificationSchema on the backend. */
export enum NotificationType {
    ProfileSubscribed = 0,
    CommentLiked = 1,
    CommentReplied = 2,
    CommentDeleted = 3,
    TranslationChapterAdded = 4,
    MangaModerated = 5,
}
export type NotificationSubscriber = {
    id: number
    slug: string
    name: string
    avatar: string | null
}

export type NotificationReply = {
    id: number
    text: string
    creator_id: number
}

/** Add each event's API detail here and its presentation to notification-registry.tsx. */
export type NotificationDetailMap = {
    [NotificationType.ProfileSubscribed]: { subscriber: NotificationSubscriber | null }
    [NotificationType.CommentReplied]: { reply: NotificationReply | null }
    [NotificationType.CommentLiked]: Record<string, unknown>
    [NotificationType.CommentDeleted]: Record<string, unknown>
    [NotificationType.TranslationChapterAdded]: Record<string, unknown>
    [NotificationType.MangaModerated]: Record<string, unknown>
}

/** The envelope also accepts future event types for the generic UI fallback. */
export interface NotificationPayload {
    id: number
    type_id: number
    detail: Record<string, unknown>
    created_at: string
    read_at: string | null
}

type Notification<T extends NotificationType = NotificationType> = {
    [K in T]: Omit<NotificationPayload, "type_id" | "detail"> & {
        type_id: K
        detail: NotificationDetailMap[K]
    }
}[T]

export default Notification
