import type Notification from "../types/notification.type"
import { NotificationType } from "../types/notification.type"

export const notificationMock: Notification = {
    id: 24,
    type_id: NotificationType.MangaModerated,
    detail: {
        status: 1,
        message: "Манга прошла модерацию и теперь доступна читателям."
    },
    created_at: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
    read_at: null
}

const examples: Notification[] = [
    notificationMock,
    {
        ...notificationMock,
        type_id: NotificationType.ProfileSubscribed,
        detail: {
            subscriber: { id: 8, slug: "reader", name: "Читатель", avatar: null }
        }
    },
    {
        ...notificationMock,
        type_id: NotificationType.CommentReplied,
        detail: {
            reply: { id: 42, text: "Спасибо за перевод! Очень жду продолжения этой истории.", creator_id: 8 }
        }
    },
    {
        ...notificationMock,
        type_id: NotificationType.TranslationChapterAdded,
        detail: {
            message: "В переводе появилась новая глава. Приятного чтения!"
        }
    },
    {
        ...notificationMock,
        type_id: NotificationType.CommentLiked,
        detail: {
            message: "Другому читателю понравился ваш комментарий."
        }
    },
    {
        ...notificationMock,
        type_id: NotificationType.CommentDeleted,
        detail: {
            message: "Ваш комментарий удалён модератором. Причина: сообщение не относится к обсуждаемой главе."
        }
    },
    {
        ...notificationMock,
        type_id: NotificationType.MangaModerated,
        detail: {
            status: 2,
            message: `Манга отправлена на доработку.
Обновите обложку и дополните описание, затем отправьте заявку повторно.`
        }
    }
]

export const notificationsMock: Notification[] = Array.from({ length: 24 }, (_, index) => {
    const date = new Date(Date.now() - (index * 3 * 60 + 5) * 60 * 1000)

    return {
        ...notificationMock,
        ...examples[index % examples.length],
        id: 24 - index,
        created_at: date.toISOString(),
        read_at: index % 3 === 2 ? date.toISOString() : null
    }
})
