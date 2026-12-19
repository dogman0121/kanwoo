import { combineReducers, configureStore } from "@reduxjs/toolkit"
import appReducer, { selectSnackbarContext, selectSnackbarOpen, setDeviceType } from "@/features/global/states/app/slice"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { useForm } from "react-hook-form"
import UpdateProfileInfoForm, { type ProfileUpdateInfoFormSchema } from "@/features/studio/forms/UpdateProfileInfoForm"
import { Provider } from "react-redux"
import { clientFetch } from "@/lib/fetch/client-fetch.util"
import ProfileSettingsRoute from "@/app/(default-layout)/me/settings/page"
import profileSettingsNavigationReducer from "@/features/profile-settings/states/navigation.slice"
import NotificationSettingsRoute from "@/app/(default-layout)/me/settings/notifications/page"
import { profileBody } from "@/features/profile-settings/states/settings"
import type { AuthProfile } from "@/types/profile"
import Layout from "@/app/(default-layout)/me/settings/layout"
import ImageCropperDialog from "@/components/ImageCropperDialog"

jest.mock("@/lib/fetch/client-fetch.util", () => ({ clientFetch: { get: jest.fn(), patch: jest.fn(), put: jest.fn() } }))
jest.mock("@/components/AvatarCropper", () => () => null)
jest.mock("@/components/ImageCropperDialog", () => jest.fn(() => null))
const mockPush = jest.fn()
jest.mock("next/navigation", () => ({
    useRouter: () => ({ refresh: jest.fn(), push: mockPush }), usePathname: () => "/me/settings",
}))

const profile = {
    id: 8, slug: "settings", name: "Reader", about: "", links: [], avatar: "old.jpg", cover: "a.webp",
} as unknown as AuthProfile

function mount(form: React.ReactNode, deviceType = "mobile") {
    const store = configureStore({
        reducer: {
            global: combineReducers({ app: appReducer }),
            auth: () => ({ authProfile: { profile: { profile } } }),
            profileSettingsNavigation: profileSettingsNavigationReducer,
        },
    })
    store.dispatch(setDeviceType(deviceType))
    render(<Provider store={store}>{form}</Provider>)
    return store
}

beforeEach(() => jest.clearAllMocks())

test("desktop settings navigation contains only section links", () => {
    mount(<Layout>Content</Layout>, "desktop")
    expect(screen.getByRole("navigation").querySelector('[aria-current="page"]')?.textContent).toBe("Основное")
    expect(screen.queryByRole("button", { name: "Разделы настроек" })).toBeNull()
    expect(screen.queryByText("@settings")).toBeNull()
    expect(screen.queryByText(profile.name)).toBeNull()
    expect(document.querySelector("img")).toBeNull()
    expect(document.querySelector('a[href="/profiles/settings"]')).toBeNull()
    expect(screen.getAllByText("Уведомления")[0].closest("a")?.getAttribute("href")).toBe("/me/settings/notifications")
})

test.each(["profile", "notifications"] as const)("mobile %s settings link back to the profile and confirm when dirty", async section => {
    if (section === "notifications") {
        jest.mocked(clientFetch.get).mockResolvedValue({
            data: {
                profile_id: profile.id, profile_new_subscriptions: true, comment_likes: true,
                comment_replies: true, translation_new_chapters: true,
            },
        } as never)
    }
    mount(section === "profile" ? <ProfileSettingsRoute /> : <NotificationSettingsRoute />)

    const backLink = screen.getByRole("link", { name: "К профилю" })
    expect(backLink.getAttribute("href")).toBe("/profiles/settings?")
    expect(screen.getByRole("banner").compareDocumentPosition(backLink)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

    if (section === "profile") {
        fireEvent.change(screen.getByLabelText("Название профиля"), { target: { value: "Черновик" } })
    } else {
        fireEvent.click(await screen.findByText("Лайки комментариев"))
    }

    const backButton = await screen.findByRole("button", { name: "К профилю" })
    fireEvent.click(backButton)
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByText("Вернуться к профилю без сохранения изменений?")).toBeTruthy()
    fireEvent.click(within(dialog).getByRole("button", { name: "Нет" }))
    await waitFor(() => expect(screen.queryByRole("dialog", { hidden: true })).toBeNull())
    expect(mockPush).not.toHaveBeenCalled()
    expect(screen.getByRole("button", { name: "К профилю" })).toBe(backButton)

    fireEvent.click(backButton)
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Да" }))
    expect(mockPush).toHaveBeenCalledWith("/profiles/settings?")
})

test.each(["Escape", "backdrop", "section", "close button"])("mobile settings drawer closes through %s", async method => {
    const store = mount(<Layout><ProfileSettingsRoute /></Layout>)
    const menu = screen.getByRole("button", { name: "Разделы настроек" })
    expect(screen.getByRole("banner").contains(menu)).toBe(true)
    expect(menu.getAttribute("aria-expanded")).toBe("false")
    expect(screen.queryByRole("navigation")).toBeNull()
    fireEvent.click(menu)
    expect(store.getState().profileSettingsNavigation.drawerOpen).toBe(true)
    const navigation = await screen.findByRole("navigation")
    expect(menu.getAttribute("aria-controls")).toBe(navigation.id)
    expect(screen.getByRole("link", { name: "Уведомления" }).getAttribute("href")).toBe("/me/settings/notifications")
    if (method === "Escape") {
        fireEvent.keyDown(navigation, { key: "Escape" })
    } else if (method === "backdrop") {
        fireEvent.click(document.querySelector(".MuiBackdrop-root")!)
    } else if (method === "section") {
        fireEvent.click(screen.getByRole("link", { name: "Основное" }))
    } else {
        fireEvent.click(screen.getByRole("button", { name: "Закрыть панель" }))
    }
    expect(menu.getAttribute("aria-expanded")).toBe("false")
    expect(store.getState().profileSettingsNavigation.drawerOpen).toBe(false)
    await waitFor(() => expect(screen.queryByRole("navigation", { hidden: true })).toBeNull())
})

function StudioForm() {
    const methods = useForm<ProfileUpdateInfoFormSchema>({ defaultValues: profile })
    return <UpdateProfileInfoForm methods={methods} />
}

test.each(["studio", "settings"])("uses the studio profile fields and sortable links in %s", page => {
    mount(page === "studio" ? <StudioForm /> : <ProfileSettingsRoute />)
    expect(screen.getByAltText("Аватар").getAttribute("src")).toBe(profile.avatar)
    expect(screen.getByRole("button", { name: "Изменить" })).toBeTruthy()
    expect(screen.getByRole("button", { name: "Удалить" })).toBeTruthy()
    expect(screen.getByLabelText("Название профиля")).toBeTruthy()
    expect(screen.getByLabelText("Тег профиля")).toBeTruthy()
    expect(screen.getByLabelText("Описание")).toBeTruthy()
    expect(screen.getByText(page === "studio" ? "0/1000" : "0/2000")).toBeTruthy()
    fireEvent.click(screen.getByText("Добавить"))
    expect(screen.getByLabelText("Переместить ссылку 1")).toBeTruthy()
    fireEvent.click(screen.getByLabelText("Удалить ссылку 1"))
    expect(screen.queryByPlaceholderText("Ссылка (URL)")).toBeNull()
})

test("the header controls the external form and restores the cover on cancel", async () => {
    mount(<ProfileSettingsRoute />, "desktop")
    const save = screen.getByRole("button", { name: "Сохранить" }) as HTMLButtonElement
    expect(save.form?.id).toBe("profile-settings")
    expect(save.disabled).toBe(true)
    const removeCover = screen.getByRole("button", { name: "Удалить шапку" }) as HTMLButtonElement
    fireEvent.click(removeCover)
    await waitFor(() => expect(save.disabled).toBe(false))
    expect(screen.queryByAltText("Обложка")).toBeNull()
    expect(removeCover.disabled).toBe(true)
    expect(screen.getByAltText("Аватар").getAttribute("src")).toBe(profile.avatar)
    fireEvent.click(screen.getByText("Отменить"))
    expect((await screen.findByAltText("Обложка")).getAttribute("src")).toBe(profile.cover)
    expect(save.disabled).toBe(true)
    expect(clientFetch.put).not.toHaveBeenCalled()
})

test.each(["mobile", "desktop"])("cover and avatar have separate controls in the artwork editor on %s", device => {
    mount(<ProfileSettingsRoute />, device)
    const coverPicker = jest.spyOn(screen.getByLabelText("Обложка"), "click").mockImplementation(() => {})
    const avatarPicker = jest.spyOn(screen.getByLabelText("Аватар"), "click").mockImplementation(() => {})
    const editAvatar = screen.getByRole("button", { name: "Изменить" })
    expect(getComputedStyle(editAvatar.parentElement!).alignSelf).toBe("flex-end")
    expect(getComputedStyle(screen.getByAltText("Аватар").parentElement!).position).toBe("relative")

    fireEvent.click(screen.getByRole("button", { name: "Редактировать шапку" }))
    expect(coverPicker).toHaveBeenCalledTimes(1)
    expect(avatarPicker).not.toHaveBeenCalled()
    fireEvent.click(editAvatar)
    expect(avatarPicker).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByRole("button", { name: "Удалить" }))
    expect(screen.queryByAltText("Аватар")).toBeNull()
    expect(screen.getByAltText("Обложка").getAttribute("src")).toBe(profile.cover)
    expect(clientFetch.put).not.toHaveBeenCalled()
})

test("rejects unsupported cover files before opening the cropper", () => {
    const store = mount(<ProfileSettingsRoute />)
    const gif = new File(["gif"], "cover.gif", { type: "image/gif" })
    fireEvent.change(screen.getByLabelText("Обложка"), { target: { files: [gif] } })
    expect(selectSnackbarOpen(store.getState())).toBe(true)
    expect(selectSnackbarContext(store.getState())).toEqual({
        type: "error", message: "Выберите JPG, PNG или WebP до 10 МБ.",
    })
    expect(screen.getByAltText("Обложка").getAttribute("src")).toBe(profile.cover)
    expect(ImageCropperDialog).not.toHaveBeenCalled()
})

test("sends the cropped file, strips UI link IDs and removes the old avatar", () => {
    const cover = new File(["cover"], "cover.jpg")
    const body = profileBody(profile, {
        ...profile, avatar: null, cover,
        links: [{ id: "local", name: "Site", link: "https://example.com" }],
    })
    expect(body.get("cover")).toBe(cover)
    expect(JSON.parse(String(body.get("data")))).toMatchObject({
        profile_id: 8, avatar: "remove", cover: "update",
    })
    expect(JSON.parse(String(body.get("data"))).links).toEqual([{ name: "Site", link: "https://example.com" }])
})

test.each(["mobile", "desktop"])("saves the current profile on %s", async device => {
    jest.mocked(clientFetch.put).mockResolvedValue({ data: { ...profile, name: "New" } } as never)
    const store = mount(<ProfileSettingsRoute />, device)
    const input = screen.getByLabelText("Название профиля") as HTMLInputElement
    const save = screen.getByRole("button", { name: "Сохранить" }) as HTMLButtonElement
    const cancel = screen.queryByRole("button", { name: "Отменить" })
    if (device === "mobile") {
        expect(cancel).toBeNull()
        expect(save.form?.compareDocumentPosition(save)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    } else {
        expect(cancel).toBeTruthy()
        fireEvent.change(input, { target: { value: "Unsaved" } })
        fireEvent.click(cancel!)
        expect(input.value).toBe("Reader")
    }
    fireEvent.change(input, { target: { value: "New" } })
    await waitFor(() => expect((screen.getByText("Сохранить") as HTMLButtonElement).disabled).toBe(false))
    fireEvent.click(screen.getByText("Сохранить"))
    await waitFor(() => expect(selectSnackbarOpen(store.getState())).toBe(true))
    expect(selectSnackbarContext(store.getState())).toEqual({ type: "success", message: "Изменения сохранены" })
    expect(screen.queryByText("Изменения сохранены")).toBeNull()
    const [url, options] = jest.mocked(clientFetch.put).mock.calls[0]
    expect(url).toBe("/profiles/me")
    expect(JSON.parse(String((options?.body as FormData).get("data")))).toEqual({
        name: "New", slug: "settings", about: "", links: [], avatar: "keep", cover: "keep", profile_id: 8,
    })
})

test("keeps the mobile save label and blocks a second submission while saving", async () => {
    let finishSave!: () => void
    jest.mocked(clientFetch.put).mockImplementationOnce(() => new Promise(resolve => {
        finishSave = () => resolve({ data: { ...profile, name: "New" } } as never)
    }))
    const store = mount(<ProfileSettingsRoute />)
    fireEvent.change(screen.getByLabelText("Название профиля"), { target: { value: "New" } })
    const save = screen.getByRole("button", { name: "Сохранить" }) as HTMLButtonElement
    await waitFor(() => expect(save.disabled).toBe(false))

    fireEvent.click(save)
    await screen.findByRole("progressbar")
    expect(screen.getByRole("button", { name: "Сохранить" })).toBe(save)
    expect(save.disabled).toBe(true)
    fireEvent.click(save)
    expect(clientFetch.put).toHaveBeenCalledTimes(1)

    finishSave()
    await waitFor(() => expect(selectSnackbarOpen(store.getState())).toBe(true))
})

test("validates links and clears the draft on desktop cancel", async () => {
    mount(<ProfileSettingsRoute />, "desktop")
    fireEvent.click(screen.getByText("Добавить"))
    fireEvent.change(screen.getByLabelText("Название"), { target: { value: "Site" } })
    fireEvent.change(screen.getByLabelText("Адрес ссылки"), { target: { value: "javascript:alert(1)" } })
    fireEvent.click(screen.getByText("Сохранить"))
    await screen.findByText(/Ссылка не валидна/)
    expect(clientFetch.put).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText("Отменить"))
    expect(screen.queryByLabelText("Название")).toBeNull()
})

test.each(["mobile", "desktop"])("saves notification settings and allows retry on %s", async device => {
    const defaults = { profile_id: 8, profile_new_subscriptions: true, comment_likes: true,
        comment_replies: true, translation_new_chapters: true }
    const changed = { ...defaults, comment_likes: false, comment_replies: false }
    jest.mocked(clientFetch.get).mockResolvedValue({ data: defaults } as never)
    jest.mocked(clientFetch.patch).mockRejectedValueOnce(new Error()).mockResolvedValueOnce({ data: changed } as never)
    const store = mount(<Layout><NotificationSettingsRoute /></Layout>, device)
    expect(await screen.findAllByRole("checkbox")).toHaveLength(4)
    const save = screen.getByRole("button", { name: "Сохранить" }) as HTMLButtonElement
    if (device === "mobile") {
        expect(screen.queryByRole("button", { name: "Отменить" })).toBeNull()
        expect(save.form?.compareDocumentPosition(save)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)

        const menu = within(screen.getByRole("banner")).getByRole("button", { name: "Разделы настроек" })
        fireEvent.click(menu)
        const navigation = await screen.findByRole("navigation")
        expect(menu.getAttribute("aria-controls")).toBe(navigation.id)
        expect(store.getState().profileSettingsNavigation.drawerOpen).toBe(true)
        fireEvent.keyDown(navigation, { key: "Escape" })
        await waitFor(() => expect(screen.queryByRole("navigation", { hidden: true })).toBeNull())
    } else {
        expect(screen.getByRole("button", { name: "Отменить" })).toBeTruthy()
        expect(save.form?.compareDocumentPosition(save)).toBe(Node.DOCUMENT_POSITION_PRECEDING)
    }
    fireEvent.click(screen.getByText("Лайки комментариев"))
    fireEvent.click(screen.getByText("Ответы на комментарии"))
    expect(clientFetch.patch).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText("Сохранить"))
    await screen.findByRole("alert")
    expect(selectSnackbarOpen(store.getState())).toBe(false)
    expect(clientFetch.patch).toHaveBeenCalledWith("/profiles/me/settings/notifications",
        { body: JSON.stringify(changed) }, { use_json: true })
    fireEvent.click(screen.getByText("Сохранить"))
    await waitFor(() => expect((screen.getByText("Сохранить") as HTMLButtonElement).disabled).toBe(true))
    expect(selectSnackbarOpen(store.getState())).toBe(true)
    expect(selectSnackbarContext(store.getState())).toEqual({ type: "success", message: "Изменения сохранены" })
    expect(screen.queryByText("Изменения сохранены")).toBeNull()
})
