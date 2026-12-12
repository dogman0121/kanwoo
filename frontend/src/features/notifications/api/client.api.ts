import { clientFetch } from "@/lib/fetch/client-fetch.util"
import type { PagePagination } from "@/lib/fetch/api-response.types"
import type Notification from "@/features/notifications/types/notification.type"

export const notificationsClientAPI = {
    list: (page = 1, perPage = 20) => clientFetch.get<Notification[], null, null, PagePagination>(
        "/notifications?" + new URLSearchParams({
            page: String(page),
            per_page: String(perPage)
        })
    ),
    readAll: () => clientFetch.post<{ success: boolean }>("/notifications/read"),
    remove: (mode: "all" | "selected", ids: number[]) => clientFetch.delete("/notifications", {
        body: JSON.stringify({
            mode,
            notifications: ids
        })
    }, { use_json: true })
}
