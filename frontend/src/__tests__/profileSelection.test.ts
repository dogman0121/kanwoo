import { configureStore } from "@reduxjs/toolkit"
import reducer, { chooseProfile } from "@/features/auth/states/auth/slice"
import { profileApiConfig } from "@/features/profile/api/routes"
import { getRoute } from "@/lib/api/trie"
import { initApiConfig } from "@/lib/api/process-query"
import { clientFetch } from "@/lib/fetch/client-fetch.util"

jest.mock("@/lib/fetch/client-fetch.util", () => ({ clientFetch: { put: jest.fn() } }))

const router = initApiConfig(profileApiConfig)

test("selects a profile through PUT /profiles/selected with profile_id", async () => {
    const store = configureStore({ reducer })
    jest.mocked(clientFetch.put).mockResolvedValue({ data: { success: true } } as never)
    await store.dispatch(chooseProfile(12)).unwrap()
    expect(clientFetch.put).toHaveBeenCalledWith("/profiles/selected",
        { body: JSON.stringify({ profile_id: 12 }) }, { use_json: true })
    expect(getRoute(router, ["profiles", "selected"]).config?.PUT?.url).toBe("/profiles/selected")
    const me = getRoute(router, ["profiles", "me"]).config
    expect(me?.GET?.url).toBe("/profiles/me")
    expect(me?.PUT?.url).toBe("/profiles/me")
    expect(me?.PATCH).toBeUndefined()
})

test("keeps the public selected profile and its subpages accessible", () => {
    const path = ["profiles", "selected"]
    expect(getRoute(router, path).config?.GET?.url).toBe("/profiles/selected")
    expect(getRoute(router, [...path, "pages", "main"]).config?.GET?.urls)
        .toEqual([{ name: "profile", url: "/profiles/selected" }])
    expect(getRoute(router, [...path, "collections"]).config?.GET?.url).toBe("/profiles/selected/collections")
    expect(getRoute(router, [...path, "manga"]).config?.GET?.url).toBe("/profiles/selected/manga")
    expect(getRoute(router, ["profiles", "settings", "manga"]).config?.GET?.url).toBe("/profiles/:slug/manga")
    expect(getRoute(router, ["profiles", "settings", "pages", "main"]).params.slug).toBe("settings")
})
