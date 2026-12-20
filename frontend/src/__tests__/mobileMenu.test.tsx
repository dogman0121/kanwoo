import "@testing-library/jest-dom"
import { fireEvent, render, screen, waitFor } from "@testing-library/react"
import { combineReducers, configureStore } from "@reduxjs/toolkit"
import { ThemeProvider } from "@mui/material"
import { AppRouterContext } from "next/dist/shared/lib/app-router-context.shared-runtime"
import { navigate } from "next/dist/client/components/navigator"
import { Provider } from "react-redux"
import MobileLayout from "@/app/(default-layout)/_layouts/mobile/Layout"
import theme from "@/constants/themes/main.theme"
import appReducer, { selectAuthDialogOpen } from "@/features/global/states/app/slice"

jest.mock("next/link", () => jest.requireActual("next/dist/client/app-dir/link"))
jest.mock("next/dist/client/components/links", () => ({
    mountLinkInstance: jest.fn(),
    unmountPrefetchableInstance: jest.fn(),
}))
jest.mock("next/dist/client/components/navigator", () => ({ navigate: jest.fn() }))

const readerProfile = { name: "Читатель", slug: "reader", unread_notifications_count: 3 }

function openMenu(profile: typeof readerProfile | null = readerProfile) {
    const store = configureStore({
        reducer: {
            auth: () => ({ authProfile: { profile: { profile } } }),
            global: combineReducers({ app: appReducer }),
        },
    })
    const router = {
        bfcacheId: "mobile-menu-test",
        back: jest.fn(),
        forward: jest.fn(),
        refresh: jest.fn(),
        push: jest.fn(),
        replace: jest.fn(),
        prefetch: jest.fn(),
        hmrRefresh: jest.fn(),
    }

    render(
        <AppRouterContext.Provider value={router}>
            <Provider store={store}>
                <ThemeProvider theme={theme}>
                    <MobileLayout>Страница</MobileLayout>
                </ThemeProvider>
            </Provider>
        </AppRouterContext.Provider>
    )
    fireEvent.click(screen.getByRole("button", { name: "Меню" }))
    return store
}

test("the mobile menu groups profile, notifications and settings and closes on navigation", async () => {
    openMenu()

    expect(screen.getByRole("link", { name: "Читатель @reader" })).toHaveAttribute("href", "/profiles/reader?")
    expect(screen.getByLabelText("Непрочитанных уведомлений: 3")).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Меню" })).not.toBeInTheDocument()
    expect(screen.queryByText("Творческая студия")).not.toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Сменить аккаунт" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Выйти" })).toBeInTheDocument()

    const settings = screen.getByRole("link", { name: "Настройки аккаунта" })
    expect(settings).toHaveAttribute("href", "/settings/security")
    fireEvent.click(settings)
    expect(jest.mocked(navigate).mock.calls[0]?.[0]).toBe("/settings/security")
    await waitFor(() => expect(settings).not.toBeInTheDocument())
})

test("changing the theme keeps the mobile menu open", () => {
    openMenu()

    const themeButton = screen.getByRole("button", { name: /Тема/ })
    const previousLabel = themeButton.textContent
    fireEvent.click(themeButton)

    expect(themeButton.textContent).not.toBe(previousLabel)
    expect(screen.getByRole("button", { name: "Закрыть меню" })).toBeInTheDocument()
})

test("the guest mobile menu allows changing the theme and dismissing the drawer", async () => {
    openMenu(null)

    const themeButton = screen.getByRole("button", { name: /Тема/ })
    const previousLabel = themeButton.textContent
    fireEvent.click(themeButton)

    expect(themeButton.textContent).not.toBe(previousLabel)
    const closeButton = screen.getByRole("button", { name: "Закрыть меню" })
    fireEvent.click(closeButton)
    await waitFor(() => expect(closeButton).not.toBeInTheDocument())
})

test("choosing to sign in from the guest mobile menu opens auth and dismisses the drawer", async () => {
    const store = openMenu(null)

    const signInButton = screen.getByRole("button", { name: "Войти или зарегистрироваться" })
    fireEvent.click(signInButton)

    expect(selectAuthDialogOpen(store.getState())).toBe(true)
    await waitFor(() => expect(signInButton).not.toBeInTheDocument())
})

