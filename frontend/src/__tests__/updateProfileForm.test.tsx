import { configureStore } from "@reduxjs/toolkit"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { Provider } from "react-redux"
import { useForm } from "react-hook-form"
import UpdateProfileForm from "@/features/profile-settings/forms/UpdateProfileForm"
import type { ProfileFields } from "@/features/profile-settings/states/settings"
import { profileClientApi } from "@/lib/fetch/features/profile/client.api"

jest.mock("@/components/AvatarCropper", () => () => null)
jest.mock("@/components/ImageCropperDialog", () => () => null)
jest.mock("@/lib/fetch/features/profile/client.api", () => ({
    profileClientApi: { checkProfileSlug: jest.fn() },
}))

const profile: ProfileFields = {
    name: "Reader", slug: "old-slug", about: "", links: [], avatar: null, cover: null,
}

function mount() {
    const onUpdate = jest.fn().mockResolvedValue(undefined)

    function Form() {
        const methods = useForm<ProfileFields>({ defaultValues: profile, mode: "onChange" })
        return (
            <>
                <UpdateProfileForm methods={methods} onUpdate={onUpdate} />
                <button type="submit" form="profile-settings">Сохранить</button>
            </>
        )
    }

    const store = configureStore({ reducer: () => ({}) })
    render(<Provider store={store}><Form /></Provider>)
    return onUpdate
}

beforeEach(() => jest.clearAllMocks())

test("keeps an existing slug with a hyphen when another field changes", async () => {
    const onUpdate = mount()
    fireEvent.change(screen.getByLabelText("Название профиля"), { target: { value: "New name" } })
    fireEvent.click(screen.getByText("Сохранить"))
    await waitFor(() => expect(onUpdate).toHaveBeenCalledWith({ ...profile, name: "New name" }, expect.anything()))
    expect(profileClientApi.checkProfileSlug).not.toHaveBeenCalled()
})

test.each([
    ["Название профиля", "   ", "Это поле не должно быть пустым"],
    ["Тег профиля", "a".repeat(33), "Не более 32 символов"],
    ["Тег профиля", "new-slug", "Допустимы латинские буквы a–z, цифры и подчёркивание"],
    ["Тег профиля", "me", "Этот тег зарезервирован"],
])("shows a validation error for %s before checking availability", async (label, value, message) => {
    const onUpdate = mount()
    fireEvent.change(screen.getByLabelText(label), { target: { value } })
    await screen.findByText(message)
    expect(profileClientApi.checkProfileSlug).not.toHaveBeenCalled()
    expect(onUpdate).not.toHaveBeenCalled()
})

test("checks availability for a new valid slug", async () => {
    jest.mocked(profileClientApi.checkProfileSlug).mockResolvedValue({ data: { available: false } } as never)
    mount()
    fireEvent.change(screen.getByLabelText("Тег профиля"), { target: { value: "new_slug" } })
    await screen.findByText("Тег занят или не удалось проверить его доступность")
    expect(profileClientApi.checkProfileSlug).toHaveBeenCalledWith("new_slug")
})
