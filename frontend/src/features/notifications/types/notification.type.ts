/** Wire format of NotificationSchema on the backend. */
export enum NotificationType {
    ProfileSubscribed = 0,
    CommentLiked = 1,
    CommentReplied = 2,
    CommentDeleted = 3,
    TranslationChapterAdded = 4,
    MangaModerated = 5,
}
export default interface Notification {
    id: number
    type_id: number
    detail: Record<string, unknown>
    created_at: string
    read_at: string | null
}
