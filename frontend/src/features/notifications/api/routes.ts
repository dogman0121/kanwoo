import type { ApiConfig } from "@/lib/api/api-config.type"

export const notificationsApiConfig: ApiConfig = {
    "/notifications": {
        GET: {
            mode: "proxy",
            url: "/notifications"
        },
        DELETE: {
            mode: "proxy",
            url: "/notifications"
        }
    },
    "/notifications/read": {
        POST: {
            mode: "proxy",
            url: "/notifications/read"
        }
    }
}
