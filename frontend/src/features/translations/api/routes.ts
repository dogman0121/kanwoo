import { ApiConfig } from "@/lib/api/api-config.type";

export const translationApiConfig: ApiConfig = {
    "/translations": {
        GET: {
            mode: "proxy",
            url: "/translations"
        }
    },
    "/translations/:id": {
        GET: {
            mode: "proxy",
            url: "/translations/:id"
        }
    },
    "/translations/:id/subscriptions": {
        POST: {
            mode: "proxy",
            url: "/translations/:id/subscriptions"
        },
        DELETE: {
            mode: "proxy",
            url: "/translations/:id/subscriptions"
        }
    },
    "/translations/:id/chapters": {
        GET: {
            mode: "transform",
            transformRequest: async (req, params) => {
                const url = new URL(req.url)

                const searchParams = url.searchParams
                searchParams.set("translation_id", params.id)

                const newHeaders = new Headers(req.headers)

                return new Request(
                    url.origin + "/chapters?" + searchParams.toString(),
                    {
                        method: "GET",
                        headers: newHeaders,
                        credentials: "include"
                    }
                )
            }
        }
    }
}
