import { act, fireEvent, render, screen } from "@testing-library/react"
import { configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import { ProfileCreate } from "@/features/auth/components/ProfileCreate"
import { authClientApi } from "@/features/auth/api/client.api"
import { profileClientApi } from "@/lib/fetch/features/profile/client.api"

jest.mock("@/features/auth/api/client.api", () => ({
    authClientApi: {createProfile: jest.fn()}
}))

jest.mock("@/lib/fetch/features/profile/client.api", () => ({
    profileClientApi: {checkProfileSlug: jest.fn()}
}))

beforeEach(() => {
    jest.useFakeTimers()
    jest.clearAllMocks()

    jest.mocked(profileClientApi.checkProfileSlug).mockResolvedValue({data: {available: true}} as never)
    jest.mocked(authClientApi.createProfile).mockResolvedValue({data: {}} as never)
})

afterEach(() => {
    jest.useRealTimers()
})

function renderForm(slug: string, name = "Профиль") {
    const store = configureStore({reducer: () => ({})})

    render(<Provider store={store}><ProfileCreate /></Provider>)

    fireEvent.change(screen.getByRole("textbox", {name: "Тег профиля"}), {
        target: {value: slug}
    })

    fireEvent.change(screen.getByRole("textbox", {name: "Отображаемое имя"}), {
        target: {value: name}
    })
}

async function clickSubmit() {
    await act(async () => {
        fireEvent.click(screen.getByRole("button", {name: "Создать"}))
    })
}

async function finishDebounce() {
    await act(async () => {
        await jest.advanceTimersByTimeAsync(500)
    })
}

test("submits on button click only after debounce and the availability response", async () => {
    let completeCheck!: (value: never) => void

    jest.mocked(profileClientApi.checkProfileSlug).mockImplementation(() => new Promise(resolve => {
        completeCheck = resolve
    }))

    renderForm("free")
    await clickSubmit()

    expect(profileClientApi.checkProfileSlug).not.toHaveBeenCalled()
    expect(authClientApi.createProfile).not.toHaveBeenCalled()

    await finishDebounce()

    expect(profileClientApi.checkProfileSlug).toHaveBeenCalledTimes(1)
    expect(profileClientApi.checkProfileSlug).toHaveBeenCalledWith("free")
    expect(authClientApi.createProfile).not.toHaveBeenCalled()

    await act(async () => {
        completeCheck({data: {available: true}} as never)
    })

    expect(authClientApi.createProfile).toHaveBeenCalledTimes(1)
    expect(authClientApi.createProfile).toHaveBeenCalledWith("Профиль", "free")
})

test("blocks an unavailable slug and submits after correcting it", async () => {
    jest.mocked(profileClientApi.checkProfileSlug).mockResolvedValueOnce({data: {available: false}} as never)

    renderForm("taken")
    await clickSubmit()
    await finishDebounce()

    expect(screen.getByText("Не удалось подтвердить доступность тега")).toBeTruthy()
    expect(authClientApi.createProfile).not.toHaveBeenCalled()

    fireEvent.change(screen.getByRole("textbox", {name: "Тег профиля"}), {
        target: {value: "free"}
    })

    await clickSubmit()
    await finishDebounce()

    expect(authClientApi.createProfile).toHaveBeenCalledWith("Профиль", "free")
})

test.each([
    ["", "Имя пользователя не должно быть пустым"],
    ["a".repeat(33), "Максимум 32 символа"],
    ["bad-tag", "Используйте строчные латинские буквы, цифры и _"]
])("shows the error for invalid slug %s without an API request", async (slug, message) => {
    renderForm(slug)
    await clickSubmit()
    await finishDebounce()

    expect(screen.getByText(message)).toBeTruthy()
    expect(profileClientApi.checkProfileSlug).not.toHaveBeenCalled()
    expect(authClientApi.createProfile).not.toHaveBeenCalled()
})

test("shows the missing name instead of silently blocking submission", async () => {
    renderForm("free", "")
    await clickSubmit()
    await finishDebounce()

    expect(screen.getByText("Введите отображаемое имя")).toBeTruthy()
    expect(authClientApi.createProfile).not.toHaveBeenCalled()
})

test("blocks submission on a check error and allows retrying", async () => {
    jest.mocked(profileClientApi.checkProfileSlug).mockRejectedValueOnce(new Error("offline"))

    renderForm("free")
    await clickSubmit()
    await finishDebounce()

    expect(screen.getByText("Не удалось подтвердить доступность тега")).toBeTruthy()
    expect(authClientApi.createProfile).not.toHaveBeenCalled()

    await clickSubmit()
    await finishDebounce()

    expect(authClientApi.createProfile).toHaveBeenCalledWith("Профиль", "free")
})
