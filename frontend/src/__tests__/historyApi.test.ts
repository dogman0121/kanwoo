import { progressClientAPI } from "@/features/progress/api/client.api"
import { progressApiConfig } from "@/features/progress/api/routes"
import { clientFetch } from "@/lib/fetch/client-fetch.util"

test("deletion uses the frontend proxy with JSON and the history IDs expected by the handler", async () => {
    const request = jest.spyOn(clientFetch, "delete").mockResolvedValue({ data: null } as never)
    try {
        await progressClientAPI.deleteHistory("selected", [1, 2])
        expect(request).toHaveBeenCalledWith("/history", {
            body: JSON.stringify({ mode: "selected", history_ids: [1, 2] })
        }, { use_json: true })
        expect(progressApiConfig["/history"].DELETE).toEqual({ mode: "proxy", url: "/progresses/history" })
    } finally {
        request.mockRestore()
    }
})

test("the actual client sends cookies, CSRF and a JSON body only to the frontend API", async () => {
    const previousName = process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME
    process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME = "history_csrf"
    document.cookie = "history_csrf=token; path=/"
    const previousFetch = global.fetch
    const fetchMock = jest.fn().mockResolvedValue({ json: async () => ({ data: { success: true } }) })
    global.fetch = fetchMock
    try {
        await progressClientAPI.deleteHistory("all", [])
        expect(fetchMock).toHaveBeenCalledWith("/api/history", expect.objectContaining({
            method: "DELETE", credentials: "include", body: JSON.stringify({ mode: "all", history_ids: [] })
        }))
        const headers = fetchMock.mock.calls[0][1].headers as Headers
        expect(headers.get("Content-Type")).toBe("application/json")
        expect(headers.get("X-CSRF-TOKEN")).toBe("token")
    } finally {
        global.fetch = previousFetch
        document.cookie = "history_csrf=; max-age=0; path=/"
        if (previousName === undefined) delete process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME
        else process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME = previousName
    }
})
