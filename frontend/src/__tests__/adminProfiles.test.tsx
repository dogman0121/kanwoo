import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { Provider } from "react-redux"
import { configureStore } from "@reduxjs/toolkit"
import ProfileFormDialog from "@/features/admin/components/ProfileFormDialog"
import ProfilesPage from "@/features/admin/pages/ProfilesPage"
import reducer, { loadProfiles, saveProfile } from "@/features/admin/states/profiles.slice"
import { adminClientApi } from "@/features/admin/api/client.api"
import { studioClientAPI } from "@/features/studio/api/client.api"
import { profileClientApi } from "@/lib/fetch/features/profile/client.api"
import { clientFetch } from "@/lib/fetch/client-fetch.util"
import { ApiError } from "@/lib/fetch/api-response.types"
import { profileApiConfig } from "@/features/profile/api/routes"
import { adminApiConfig } from "@/features/admin/api/routes"
import type { Profile } from "@/types/profile"

jest.mock("@/features/admin/api/client.api", () => ({ adminClientApi: { getProfiles: jest.fn(), createProfile: jest.fn() } }))
jest.mock("@/features/studio/api/client.api", () => ({ studioClientAPI: { updateProfileInfo: jest.fn() } }))
jest.mock("@/lib/fetch/client-fetch.util", () => ({ clientFetch: { get: jest.fn() } }))
jest.mock("@/components/AvatarCropper", () => () => null)

const profile: Profile = { id: 1, name: "Первый", slug: "first", avatar: "/avatar.png", about: "Описание",
    links: [{ name: "Сайт", link: "https://example.com" }], created_at: "2026-01-01", subscribers_count: 0 }
const response = (data = [profile], page = 1, total = 2) => ({ data, pagination: { page, per_page: 1, total_count: total }, metadata: null, context: null, permission: null })
const makeStore = () => configureStore({ reducer: { adminProfiles: reducer } })

beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(adminClientApi.getProfiles).mockResolvedValue(response())
    jest.mocked(clientFetch.get).mockResolvedValue({ data: { available: true } } as never)
})

test("uses the configured proxy paths for slug checking and creation", async () => {
    await profileClientApi.checkProfileSlug("first")
    expect(clientFetch.get).toHaveBeenCalledWith("/profiles/check-slug?slug=first")
    expect(profileApiConfig["/profiles/check-slug"].GET).toMatchObject({ url: "/profiles/check_slug" })
    expect(adminApiConfig["/admin/profiles"].POST).toMatchObject({ url: "/admin/profiles" })
})

test("loads additional pages and ignores an obsolete search response", async () => {
    const store = makeStore()
    await store.dispatch(loadProfiles({ query: "" }))
    jest.mocked(adminClientApi.getProfiles).mockResolvedValueOnce(response([{ ...profile, id: 2 }], 2))
    await store.dispatch(loadProfiles({ query: "", next: true }))
    expect(store.getState().adminProfiles.items.map(item => item.id)).toEqual([1, 2])
    await store.dispatch(loadProfiles({ query: "", next: true }))
    expect(adminClientApi.getProfiles).toHaveBeenCalledTimes(2)

    let resolveOld!: (value: ReturnType<typeof response>) => void
    jest.mocked(adminClientApi.getProfiles).mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve }))
    const old = store.dispatch(loadProfiles({ query: "old" }))
    jest.mocked(adminClientApi.getProfiles).mockResolvedValueOnce(response([{ ...profile, name: "Новый" }]))
    await store.dispatch(loadProfiles({ query: "new" }))
    resolveOld(response())
    await old
    expect(store.getState().adminProfiles.items[0].name).toBe("Новый")
})

test("creates with multipart and updates while retaining description and links", async () => {
    const store = makeStore()
    const avatar = new File(["avatar"], "avatar.png", { type: "image/png" })
    jest.mocked(adminClientApi.createProfile).mockResolvedValue({ data: profile } as never)
    await store.dispatch(saveProfile({ values: { name: "  Имя  ", slug: "new", avatar } })).unwrap()
    const created = jest.mocked(adminClientApi.createProfile).mock.calls[0][0]
    expect(created.get("avatar")).toBe(avatar)
    expect(created.get("name")).toBe("Имя")
    expect(created.get("slug")).toBe("new")

    jest.mocked(studioClientAPI.updateProfileInfo).mockResolvedValue({ data: profile } as never)
    for (const [value, action] of [[profile.avatar, "keep"], [null, "delete"], [avatar, "update"]] as const) {
        await store.dispatch(saveProfile({ profile, values: { name: "Имя", slug: "renamed", avatar: value } })).unwrap()
        const [slug, body] = jest.mocked(studioClientAPI.updateProfileInfo).mock.calls.at(-1)!
        expect(slug).toBe("first")
        expect(JSON.parse(body.get("data") as string)).toEqual({ name: "Имя", slug: "renamed", about: profile.about,
            links: profile.links, avatar: { action } })
    }
})

test("renders the list, searches, and retries a failed request", async () => {
    jest.mocked(adminClientApi.getProfiles).mockRejectedValueOnce(new Error("offline"))
    render(<Provider store={makeStore()}><ProfilesPage /></Provider>)
    fireEvent.click(await screen.findByRole("button", { name: "Повторить загрузку" }))
    expect(await screen.findByText("Первый")).toBeTruthy()
    fireEvent.change(screen.getByRole("textbox", { name: "Поиск профилей" }), { target: { value: "new" } })
    await waitFor(() => expect(adminClientApi.getProfiles).toHaveBeenLastCalledWith("new", 1))
    fireEvent.click(await screen.findByRole("button", { name: /Первый.*@first/ }))
    fireEvent.click(screen.getByRole("button", { name: "Редактировать" }))
    expect(await screen.findByDisplayValue("first")).toBeTruthy()
    jest.mocked(studioClientAPI.updateProfileInfo).mockResolvedValue({ data: { ...profile, name: "Изменённый" } } as never)
    jest.mocked(adminClientApi.getProfiles).mockResolvedValue(response([{ ...profile, name: "Изменённый" }]))
    fireEvent.change(screen.getByRole("textbox", { name: "Имя" }), { target: { value: "Изменённый" } })
    await waitFor(() => expect((screen.getByRole("button", { name: "Сохранить" }) as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(screen.getByRole("button", { name: "Сохранить" }))
    expect(await screen.findByText("Изменённый")).toBeTruthy()
    expect(screen.queryByRole("dialog")).toBeNull()
    expect(clientFetch.get).not.toHaveBeenCalled()
})

test("blocks unavailable slugs and displays server field errors without closing", async () => {
    const onSaved = jest.fn()
    jest.mocked(clientFetch.get).mockResolvedValue({ data: { available: false } } as never)
    render(<Provider store={makeStore()}><ProfileFormDialog onClose={jest.fn()} onSaved={onSaved} /></Provider>)
    fireEvent.change(screen.getByRole("textbox", { name: "Имя" }), { target: { value: "Новое имя" } })
    fireEvent.change(screen.getByRole("textbox", { name: "Тег" }), { target: { value: "taken" } })
    expect(await screen.findByText("Этот тег занят")).toBeTruthy()
    expect((screen.getByRole("button", { name: "Создать" }) as HTMLButtonElement).disabled).toBe(true)
    jest.mocked(clientFetch.get).mockResolvedValue({ data: { available: true } } as never)
    fireEvent.change(screen.getByRole("textbox", { name: "Тег" }), { target: { value: "free" } })
    await waitFor(() => expect((screen.getByRole("button", { name: "Создать" }) as HTMLButtonElement).disabled).toBe(false))
    jest.mocked(adminClientApi.createProfile).mockRejectedValue(new ApiError("invalid", { slug: ["Тег уже занят"] }))
    fireEvent.click(screen.getByRole("button", { name: "Создать" }))
    expect(await screen.findByText("Тег уже занят")).toBeTruthy()
    expect(onSaved).not.toHaveBeenCalled()
})
