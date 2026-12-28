import React from "react"
import "@testing-library/jest-dom"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { combineReducers, configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import pageReducer, { initProfile, setInfoModalOpen } from "@/lib/state/features/profile-page/page/slice"
import { selectIsSubscribed } from "@/lib/state/features/profile-page/page/selectors"
import ProfileDesktopPage from "@/features/profile/pages/ProfileDesktopPage"
import ProfileMobilePage from "@/features/profile/pages/ProfileMobilePage"
import ProfileInfoModal from "@/features/profile/components/ProfileInfoModal"
import { ThemeProvider } from "@mui/material/styles"
import mainTheme from "@/constants/themes/main.theme"

jest.mock("@/features/profile/components/Posts", () => ({ __esModule: true, default: () => <div>Profile posts</div> }))
jest.mock("@/features/profile/components/mobile/Options", () => ({ __esModule: true, default: () => null }))
jest.mock("@/components/app/AppPageHeader", () => ({ __esModule: true, default: () => null, BackButton: () => null }))
jest.mock("@/features/auth/states/auth-profile", () => ({ selectAuthProfile: () => null }))

const profile = { id: 7, slug: "author", name: "Author", avatar: "", about: "About author", links: [], created_at: "2026-01-01", subscribers_count: 3 }

test("desktop cover stays above posts and below the profile avatar and tabs", () => {
    const store = configureStore({ reducer: { profilePage: combineReducers({ page: pageReducer }) } })
    const { container } = render(<Provider store={store}><ProfileDesktopPage profile={{ ...profile, cover: "/cover.jpg" }} profileContext={{ viewer: { is_subscribed: false } }} /></Provider>)
    expect(container.querySelector('img[src="/cover.jpg"]')?.parentElement)
        .toHaveStyle({ position: "sticky", zIndex: "1" })
    expect(container.querySelector(".MuiAvatar-root")?.parentElement)
        .toHaveStyle({ position: "sticky", zIndex: "2" })
    expect(screen.getByRole("button", { name: "Посты" }).closest(".MuiToggleButtonGroup-root"))
        .toHaveStyle({ position: "sticky", zIndex: "2", top: "64px" })
    expect(screen.getByText("Profile posts").parentElement).toHaveStyle({ isolation: "isolate" })
})

test.each([ProfileDesktopPage, ProfileMobilePage])("initializes the page, changes tabs, closes info, and replaces profile context: %p", Component => {
    const store = configureStore({ reducer: { profilePage: combineReducers({ page: pageReducer }) } })
    const renderPage = (data = profile, subscribed = true) => <Provider store={store}><Component profile={data} profileContext={{ viewer: { is_subscribed: subscribed } }} /></Provider>
    const { rerender } = render(renderPage())
    expect(screen.getByRole("button", { name: "Отписаться" })).toBeInTheDocument()
    expect(selectIsSubscribed(store.getState())).toBe(true)
    expect(screen.getByText("Profile posts")).toBeInTheDocument()
    fireEvent.click(screen.getByRole(Component === ProfileDesktopPage ? "button" : "tab", { name: "Коллекции" }))
    expect(store.getState().profilePage.page.ui.section).toBe("collections")
    fireEvent.click(screen.getByRole("button", { name: "Показать еще" }))
    expect(screen.getByRole("dialog")).toHaveTextContent("About author")
    fireEvent.click(screen.getByRole("dialog").querySelector("button")!)
    expect(store.getState().profilePage.page.ui.infoModalOpen).toBe(false)
    rerender(renderPage({ ...profile, id: 8, slug: "other", name: "Other" }, false))
    expect(store.getState().profilePage.page.profile?.slug).toBe("other")
    expect(selectIsSubscribed(store.getState())).toBe(false)
    expect(screen.getByRole("button", { name: "Подписаться" })).toBeInTheDocument()
})

test.each([false, true])("profile info handles empty and long content with links: %p", hasContent => {
    const store = configureStore({ reducer: { profilePage: combineReducers({ page: pageReducer }) } })
    const about = "Первая строка\n" + "Описание".repeat(200)
    const url = "https://example.com/" + "path".repeat(100)
    store.dispatch(initProfile({
        profile: { ...profile, about: hasContent ? about : "", links: hasContent ? [{ name: "Сайт", link: url }] : [] },
        profileContext: { viewer: { is_subscribed: false } },
    }))
    store.dispatch(setInfoModalOpen(true))
    render(<ThemeProvider theme={mainTheme}><Provider store={store}><ProfileInfoModal /></Provider></ThemeProvider>)
    const dialog = within(screen.getByRole("dialog", { name: "Информация" }))
    expect(dialog.getByText(hasContent ? (_, element) => element?.textContent === about : "Нет описания")).toBeInTheDocument()
    expect(dialog.getByText("Подписчики: 3")).toBeInTheDocument()
    if (hasContent) {
        expect(dialog.getByRole("link", { name: url })).toHaveAttribute("href", url)
    } else {
        expect(dialog.queryByText("Ссылки")).not.toBeInTheDocument()
    }
    fireEvent.click(dialog.getByRole("button", { name: "Закрыть информацию профиля" }))
    expect(store.getState().profilePage.page.ui.infoModalOpen).toBe(false)
})
