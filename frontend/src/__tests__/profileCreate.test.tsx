import { act, fireEvent, render, screen } from "@testing-library/react"
import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import { ProfileCreate } from "@/features/auth/panels/core/ProfileCreate"
import { authClientApi } from "@/features/auth/api/client.api"
import { profileClientApi } from "@/lib/fetch/features/profile/client.api"

jest.mock("@/features/auth/api/client.api", () => ({
    authClientApi: {createProfile: jest.fn()}
}))
jest.mock("@/lib/fetch/features/profile/client.api", () => ({
    profileClientApi: {checkProfileSlug: jest.fn()}
}))

const onCreated = jest.fn()

beforeEach(() => {
    jest.clearAllMocks()
    jest.mocked(authClientApi.createProfile).mockResolvedValue({data: {}} as never)
})

function renderForm(name: string) {
    const store = configureStore({reducer: () => ({})})
    render(<Provider store={store}><ProfileCreate onCreated={onCreated} onBack={jest.fn()} /></Provider>)
    fireEvent.change(screen.getByRole("textbox", {name: "Имя профиля"}), {target: {value: name}})
}

async function clickSubmit() {
    await act(async () => {
        fireEvent.click(screen.getByRole("button", {name: "Создать"}))
    })
}

test("submits a Cyrillic name with spaces without checking uniqueness or asking for a slug", async () => {
    renderForm("Иван Петров")
    await clickSubmit()
    expect(authClientApi.createProfile).toHaveBeenCalledWith("Иван Петров")
    expect(profileClientApi.checkProfileSlug).not.toHaveBeenCalled()
    expect(screen.queryByLabelText("Тег профиля")).toBeNull()
    expect(onCreated).toHaveBeenCalledWith({})
})

test.each([
    ["", "Введите имя профиля"],
    ["   ", "Введите имя профиля"],
    ["a".repeat(33), "Максимум 32 символа"]
])("rejects invalid name %s", async (name, message) => {
    renderForm(name)
    await clickSubmit()
    expect(screen.getByText(message)).toBeTruthy()
    expect(authClientApi.createProfile).not.toHaveBeenCalled()
})

test("shows creation errors and allows retrying without reporting success", async () => {
    jest.mocked(authClientApi.createProfile).mockRejectedValueOnce(new Error("offline"))
    renderForm("Профиль")
    await clickSubmit()
    expect(screen.getByText("Не удалось создать профиль. Попробуйте снова.")).toBeTruthy()
    expect(onCreated).not.toHaveBeenCalled()
    await clickSubmit()
    expect(onCreated).toHaveBeenCalledTimes(1)
})
