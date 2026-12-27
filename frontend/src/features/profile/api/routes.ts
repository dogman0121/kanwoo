import { ApiConfig } from "@/lib/api/api-config.type";

// Static nodes take precedence over :slug in the API router, including for child routes.
function publicProfileRoutes(path: string): ApiConfig {
    return {
        [path]: { GET: { mode: "proxy", url: path } },
        [`${path}/pages/main`]: {
            GET: { mode: "aggregate", urls: [{ name: "profile", url: path }] },
        },
        [`${path}/collections`]: { GET: { mode: "proxy", url: `${path}/collections` } },
        [`${path}/posts`]: { GET: { mode: "proxy", url: `${path}/posts` } },
        [`${path}/manga`]: { GET: { mode: "proxy", url: `${path}/manga` } },
        [`${path}/translations`]: { GET: { mode: "proxy", url: `${path}/translations` } },
        [`${path}/progresses`]: { GET: { mode: "proxy", url: `${path}/progress` } },
    }
}

const selected = "/profiles/selected"
const selectedRoutes = publicProfileRoutes(selected)

export const profileApiConfig: ApiConfig = {
    "/profiles": {
        GET: {
            mode: "proxy",
            url: "/profiles"
        },
        POST: {
            mode: "proxy",
            url: "/profiles"
        }
    },
    "/profiles/me/settings/notifications": {
        GET: { mode: "proxy", url: "/profiles/me/settings/notifications" },
        PATCH: { mode: "proxy", url: "/profiles/me/settings/notifications" },
    },
    "/profiles/me": {
        PUT: { mode: "proxy", url: "/profiles/me" },
        GET: {
            mode: "proxy",
            url: "/profiles/me"
        }
    },
    ...publicProfileRoutes("/profiles/:slug"),
    ...selectedRoutes,
    [selected]: {
        ...selectedRoutes[selected],
        PUT: { mode: "proxy", url: selected },
    },
    "/profiles/check-slug": {
        GET: {
            mode: "proxy",
            url: "/profiles/check_slug"
        }
    },
}
