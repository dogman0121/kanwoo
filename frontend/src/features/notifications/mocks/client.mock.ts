import { notificationsMock } from "./notification.mock"

let notifications = [...notificationsMock]

export const notificationsMockAPI = {
    async list(page = 1, perPage = 20) {
        return {
            data: notifications.slice((page - 1) * perPage, page * perPage),
            metadata: null,
            context: null,
            permission: null,
            pagination: {
                page,
                per_page: perPage,
                total_count: notifications.length
            }
        }
    },
    async readAll() {
        const readAt = new Date().toISOString()
        notifications = notifications.map(notification => ({
            ...notification,
            read_at: notification.read_at ?? readAt
        }))

        return {
            data: { success: true },
            metadata: null,
            context: null,
            permission: null,
            pagination: null
        }
    },
    async remove(mode: "all" | "selected", ids: number[]) {
        notifications = mode === "all" ? [] : notifications.filter(notification => !ids.includes(notification.id))

        return {
            data: null,
            metadata: null,
            context: null,
            permission: null,
            pagination: null
        }
    },
    async profile() {
        return {
            data: {
                unread_notifications_count: notifications.filter(notification => notification.read_at === null).length
            },
            metadata: null,
            context: null,
            permission: null,
            pagination: null
        }
    }
}
