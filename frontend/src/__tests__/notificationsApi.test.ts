import { notificationsClientAPI as api } from "@/features/notifications/api/client.api"
import { notificationsApiConfig } from "@/features/notifications/api/routes"
import { clientFetch } from "@/lib/fetch/client-fetch.util"

test("list preserves backend page pagination and both proxy routes", async () => {
    const request = jest.spyOn(clientFetch, "get").mockResolvedValue({ data: [] } as never)
    try {
        await api.list(2, 5)
        expect(request).toHaveBeenCalledWith("/notifications?page=2&per_page=5")
        expect(notificationsApiConfig["/notifications"].GET).toEqual({ mode: "proxy", url: "/notifications" })
        expect(notificationsApiConfig["/notifications/read"].POST).toEqual({ mode: "proxy", url: "/notifications/read" })
    } finally { request.mockRestore() }
})

test("read all sends cookies and CSRF through the actual frontend client", async () => {
    const oldName = process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME
    const oldFetch = global.fetch
    process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME = "notifications_csrf"
    document.cookie = "notifications_csrf=token; path=/"
    const fetchMock = jest.fn().mockResolvedValue({ json: async () => ({ data: { success: true } }) })
    global.fetch = fetchMock
    try {
        await api.readAll()
        expect(fetchMock).toHaveBeenCalledWith("/api/notifications/read", expect.objectContaining({ method: "POST", credentials: "include" }))
        expect((fetchMock.mock.calls[0][1].headers as Headers).get("X-CSRF-TOKEN")).toBe("token")
    } finally {
        global.fetch = oldFetch
        document.cookie = "notifications_csrf=; max-age=0; path=/"
        if (oldName === undefined) delete process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME
        else process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME = oldName
    }
})


test("deletion uses the backend mode and notifications fields through the proxy", async () => {
    const request = jest.spyOn(clientFetch, "delete").mockResolvedValue({ data: { success: true } } as never)
    try {
        await api.remove("selected", [1, 2])
        expect(request).toHaveBeenCalledWith("/notifications", {
            body: JSON.stringify({ mode: "selected", notifications: [1, 2] })
        }, { use_json: true })
        expect(notificationsApiConfig["/notifications"].DELETE).toEqual({ mode: "proxy", url: "/notifications" })
    } finally {
        request.mockRestore()
    }
})

test("deleting all sends cookies, CSRF and JSON through the actual frontend client", async () => {
    const oldName = process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME
    const oldFetch = global.fetch
    process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME = "notifications_csrf"
    document.cookie = "notifications_csrf=token; path=/"
    const fetchMock = jest.fn().mockResolvedValue({ json: async () => ({ data: { success: true } }) })
    global.fetch = fetchMock
    try {
        await api.remove("all", [])
        expect(fetchMock).toHaveBeenCalledWith("/api/notifications", expect.objectContaining({
            method: "DELETE",
            credentials: "include",
            body: JSON.stringify({ mode: "all", notifications: [] })
        }))
        const headers = fetchMock.mock.calls[0][1].headers as Headers
        expect(headers.get("X-CSRF-TOKEN")).toBe("token")
        expect(headers.get("Content-Type")).toBe("application/json")
    } finally {
        global.fetch = oldFetch
        document.cookie = "notifications_csrf=; max-age=0; path=/"
        if (oldName === undefined) delete process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME
        else process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME = oldName
    }
})
