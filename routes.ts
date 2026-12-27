import type { ApiConfig } from "@/lib/api/api-config.type"

export const postApiConfig: ApiConfig = {
    "/posts": {
        GET: { mode: "proxy", url: "/posts" },
        POST: { mode: "proxy", url: "/posts" },
    },
    "/posts/:id": {
        GET: { mode: "proxy", url: "/posts/:id" },
        DELETE: { mode: "proxy", url: "/posts/:id" },
    },
    "/posts/:id/likes": {
        PUT: { mode: "proxy", url: "/posts/:id/likes" },
        DELETE: { mode: "proxy", url: "/posts/:id/likes" },
    },
    "/posts/:id/votes": {
        PATCH: { mode: "proxy", url: "/posts/:id/votes" },
    },
}
