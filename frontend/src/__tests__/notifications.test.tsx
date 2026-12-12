import "@testing-library/jest-dom"
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { combineReducers, configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import reducer, { deleteNotifications, loadNotifications, readAllNotifications, setAllNotificationsSelected, setNotificationSelected } from "@/features/notifications/states/slice"
import authReducer, { setAuthProfile } from "@/features/auth/states/auth-profile/auth-profile.slice"
import appReducer from "@/features/global/states/app/slice"
import { notificationsClientAPI as api } from "@/features/notifications/api/client.api"
import NotificationsList from "@/features/notifications/components/NotificationsList"
import NotificationsMenu from "@/features/notifications/components/NotificationsMenu"
import NotificationsPage from "@/features/notifications/pages/NotificationsPage"
import ReadAllNotificationsButton from "@/features/notifications/components/ReadAllNotificationsButton"
import NotificationItem from "@/features/notifications/components/NotificationItem"
import AuthProfileProvider from "@/app/_components/AuthProfileProvider"
import CommentDatePassed from "@/features/comment/components/ui/CommentDatePassed"
import type Notification from "@/features/notifications/types/notification.type"
import type { AuthProfile } from "@/types/profile"
import type { ReactNode } from "react"

jest.mock("@/features/notifications/api/client.api", () => ({ notificationsClientAPI: {
    list: jest.fn(), readAll: jest.fn(), remove: jest.fn(),
} }))
jest.mock("next/navigation", () => ({ notFound: jest.fn(() => null), useRouter: () => ({ back: jest.fn(), push: jest.fn() }) }))
let mockUseActualInfiniteScroll = false

jest.mock("react-infinite-scroll-component", () => ({ __esModule: true,
    default: (props: { children: ReactNode, hasMore: boolean, next: () => void, loader?: ReactNode, dataLength: number }) => {
        if (mockUseActualInfiniteScroll) {
            const InfiniteScroll = jest.requireActual("react-infinite-scroll-component").default
            return <InfiniteScroll {...props} />
        }

        return <>{props.children}{props.hasMore && <button onClick={props.next}>Следующая страница</button>}</>
    },
}))
const profile = { id: 1, name: "Тест", unread_notifications_count: 2 } as AuthProfile
const entry = (id: number, type_id = 5, read_at: string | null = null): Notification => ({
    id, type_id, read_at, detail: { status: 2, message: "Сообщение " + id },
    created_at: id === 3 ? "2026-11-30T12:00:00" : "2026-12-01T12:00:00",
})
const page = (data = [entry(1), entry(2)], page = 1, total = data.length) => ({
    data, pagination: { page, per_page: 20, total_count: total }, metadata: null, context: null, permission: null,
})
const createStore = () => {
    const store = configureStore({ reducer: {
        notifications: reducer,
        auth: combineReducers({ authProfile: combineReducers({ profile: authReducer }) }),
        global: combineReducers({ app: appReducer }),
    } })
    store.dispatch(setAuthProfile(profile))
    return store
}
beforeEach(() => {
    mockUseActualInfiniteScroll = false
    jest.resetAllMocks()
    jest.mocked(api.list).mockResolvedValue(page())
    jest.mocked(api.readAll).mockResolvedValue({ data: { success: true } } as never)
    jest.mocked(api.remove).mockResolvedValue({ data: { success: true } } as never)
})

test("menu loads five recent notifications and links to the full page without marking read", async () => {
    const store = createStore()
    render(<Provider store={store}><NotificationsMenu /></Provider>)
    fireEvent.click(screen.getByRole("button", { name: "Уведомления" }))
    expect(await screen.findByText("Сообщение 1")).toBeInTheDocument()
    expect(api.list).toHaveBeenCalledWith(1, 5)
    const link = screen.getByRole("link", { name: "Показать все уведомления" })
    expect(new URL(link.getAttribute("href")!, "https://kanwoo.local").pathname).toBe("/notifications")
    expect(api.readAll).not.toHaveBeenCalled()
})

test("page groups dates and appends the next API page without duplicates", async () => {
    const store = createStore()
    jest.mocked(api.list).mockResolvedValueOnce(page([entry(1), entry(2)], 1, 21))
        .mockResolvedValueOnce(page([entry(2), entry(3)], 2, 21))
    render(<Provider store={store}><NotificationsPage desktop /></Provider>)
    expect(await screen.findByText("Сообщение 1")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Следующая страница" }))
    expect(await screen.findByText("Сообщение 3")).toBeInTheDocument()
    expect(api.list).toHaveBeenLastCalledWith(2, 20)
    expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(2)
    expect(screen.getAllByText("Сообщение 2")).toHaveLength(1)
    expect(screen.queryByRole("button", { name: "Следующая страница" })).not.toBeInTheDocument()
})

test("read all refreshes notifications and clears the local unread count", async () => {
    const store = createStore()
    render(<Provider store={store}><ReadAllNotificationsButton /><NotificationsList /></Provider>)
    await screen.findByText("Сообщение 1")
    jest.mocked(api.list).mockResolvedValue(page([entry(1, 5, "2026-12-02T00:00:00")]))
    fireEvent.click(screen.getByRole("button", { name: "Прочитать все" }))
    await waitFor(() => expect(store.getState().auth.authProfile.profile.profile?.unread_notifications_count).toBe(0))
    await waitFor(() => expect(screen.queryAllByLabelText("Не прочитано")).toHaveLength(0))
    expect(store.getState().auth.authProfile.profile.profile?.unread_notifications_count).toBe(0)
    expect(screen.getByRole("button", { name: "Прочитать все" })).toBeDisabled()
})

test("failed reading preserves entries and count and allows retry", async () => {
    const store = createStore()
    await store.dispatch(loadNotifications({ view: "page" }))
    jest.mocked(api.readAll).mockRejectedValueOnce(new Error("offline"))
    await store.dispatch(readAllNotifications())
    expect(store.getState().notifications.page.items.map(item => item.id)).toEqual([1, 2])
    expect(store.getState().notifications.page.items[0].read_at).toBeNull()
    expect(store.getState().auth.authProfile.profile.profile?.unread_notifications_count).toBe(2)
    expect(store.getState().notifications.reading).toBe(false)
    expect(store.getState().global.app.ui.snackbar.context.type).toBe("error")
})

test("list failure can be retried and an empty response has an explicit state", async () => {
    const store = createStore()
    jest.mocked(api.list).mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(page([]))
    render(<Provider store={store}><NotificationsList /></Provider>)
    fireEvent.click(await screen.findByRole("button", { name: "Повторить загрузку" }))
    expect(await screen.findByText("У вас пока нет уведомлений.")).toBeInTheDocument()
    expect(api.list).toHaveBeenLastCalledWith(1, 20)
})

test("profile and manga events have different visual components and unknown types have a fallback", () => {
    const { rerender } = render(<NotificationItem notification={entry(1, 0)} />)
    expect(screen.getByTestId("PersonRoundedIcon")).toBeInTheDocument()
    expect(screen.getByText("Новый подписчик")).toBeInTheDocument()
    rerender(<NotificationItem notification={entry(1, 5)} />)
    expect(screen.getByTestId("MenuBookRoundedIcon")).toBeInTheDocument()
    expect(screen.queryByRole("link")).not.toBeInTheDocument()
    expect(screen.queryByRole("button")).not.toBeInTheDocument()
    rerender(<NotificationItem notification={entry(1, 100)} />)
    expect(screen.getByText("Новое уведомление")).toBeInTheDocument()
})

test("a failed list refresh does not restore the count after successfully reading notifications", async () => {
    const store = createStore()
    jest.mocked(api.list).mockRejectedValueOnce(new Error("offline"))
    const result = await store.dispatch(readAllNotifications())
    expect(readAllNotifications.fulfilled.match(result)).toBe(true)
    expect(store.getState().auth.authProfile.profile.profile?.unread_notifications_count).toBe(0)
    expect(store.getState().notifications.menu.error).toBe(true)
})

test("mobile page offers selection and deletion without read-all", async () => {
    const store = createStore()
    render(<Provider store={store}><NotificationsPage /></Provider>)
    expect(await screen.findByText("Сообщение 1")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Уведомления" })).toBeInTheDocument()
    expect(screen.queryByRole("button", { name: "Прочитать все" })).not.toBeInTheDocument()
    expect(screen.getByRole("checkbox", { name: "Выбрать все" })).toBeEnabled()
    expect(screen.getByRole("button", { name: "Удалить" })).toBeDisabled()
})


test("selected deletion waits for success then reloads the page and menu and updates count", async () => {
    const store = createStore()
    await store.dispatch(loadNotifications({ view: "menu" }))
    render(<Provider store={store}><NotificationsPage desktop /></Provider>)
    await screen.findByText("Сообщение 1")
    expect(screen.queryByRole("button", { name: "Прочитать все" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Удалить" })).toBeDisabled()
    fireEvent.click(screen.getByRole("checkbox", { name: "Выбрать уведомление 1" }))

    let resolve!: (value: Awaited<ReturnType<typeof api.remove>>) => void
    jest.mocked(api.remove).mockReturnValueOnce(new Promise(done => { resolve = done }))
    jest.mocked(api.list).mockResolvedValue(page([entry(2)]))
    fireEvent.click(screen.getByRole("button", { name: "Удалить" }))
    expect(api.remove).toHaveBeenCalledWith("selected", [1])
    expect(screen.getByText("Сообщение 1")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Удалить" })).toBeDisabled()
    expect(screen.getByRole("checkbox", { name: "Выбрать уведомление 1" })).toBeDisabled()

    await act(async () => { resolve({ data: { success: true } } as never) })
    await waitFor(() => expect(screen.queryByText("Сообщение 1")).not.toBeInTheDocument())
    expect(await screen.findByText("Сообщение 2")).toBeInTheDocument()
    expect(api.list).toHaveBeenLastCalledWith(1, 20)
    expect(store.getState().notifications.menu.items.map(item => item.id)).toEqual([2])
    expect(store.getState().notifications.selectedIDs).toEqual([])
    expect(store.getState().auth.authProfile.profile.profile?.unread_notifications_count).toBe(0)
    expect(api.list).toHaveBeenNthCalledWith(3, 1, 5)
    expect(api.list).toHaveBeenNthCalledWith(4, 1, 20)
})

test("select all applies to unloaded notifications and includes subsequently loaded pages", async () => {
    const store = createStore()
    jest.mocked(api.list).mockResolvedValueOnce(page([entry(1), entry(2)], 1, 21))
        .mockResolvedValueOnce(page([entry(3)], 2, 21))
        .mockResolvedValue(page([]))
    render(<Provider store={store}><NotificationsPage desktop /></Provider>)
    await screen.findByText("Сообщение 1")
    fireEvent.click(screen.getByRole("checkbox", { name: "Выбрать все" }))
    fireEvent.click(screen.getByRole("button", { name: "Следующая страница" }))
    expect(await screen.findByRole("checkbox", { name: "Выбрать уведомление 3" })).toBeChecked()
    fireEvent.click(screen.getByRole("button", { name: "Удалить" }))
    expect(await screen.findByText("У вас пока нет уведомлений.")).toBeInTheDocument()
    expect(api.remove).toHaveBeenCalledWith("all", [])
    expect(screen.getByRole("button", { name: "Удалить" })).toBeDisabled()
})

test("deselecting an item after select all keeps the other loaded items selected", async () => {
    const store = createStore()
    await store.dispatch(loadNotifications({ view: "page" }))
    store.dispatch(setAllNotificationsSelected(true))
    store.dispatch(setNotificationSelected({ id: 1, selected: false }))
    expect(store.getState().notifications.allSelected).toBe(false)
    expect(store.getState().notifications.selectedIDs).toEqual([2])
    await store.dispatch(deleteNotifications())
    expect(api.remove).toHaveBeenCalledWith("selected", [2])
})

test("deletion failure retains notifications, selection and unread count", async () => {
    const store = createStore()
    await store.dispatch(loadNotifications({ view: "page" }))
    store.dispatch(setNotificationSelected({ id: 1, selected: true }))
    jest.mocked(api.remove).mockRejectedValueOnce(new Error("offline"))
    const result = await store.dispatch(deleteNotifications())
    expect(deleteNotifications.rejected.match(result)).toBe(true)
    expect(store.getState().notifications.page.items.map(item => item.id)).toEqual([1, 2])
    expect(store.getState().notifications.selectedIDs).toEqual([1])
    expect(store.getState().notifications.deleting).toBe(false)
    expect(store.getState().auth.authProfile.profile.profile?.unread_notifications_count).toBe(2)
    expect(api.list).toHaveBeenCalledTimes(1)
    expect(store.getState().global.app.ui.snackbar.context.message).toContain("Не удалось удалить")
})

test("delete is disabled in the page UI until notifications are selected", async () => {
    const store = createStore()
    render(<Provider store={store}><NotificationsPage desktop /></Provider>)
    await screen.findByText("Сообщение 1")
    fireEvent.click(screen.getByRole("button", { name: "Удалить" }))
    expect(api.remove).not.toHaveBeenCalled()
})


test("notifications and comments share relative time, shown beside the notification title", () => {
    const now = jest.spyOn(Date, "now").mockReturnValue(new Date("2026-12-11T12:05:00Z").getTime())
    const createdAt = "2026-12-11T12:00:00Z"

    try {
        render(
            <>
                <NotificationItem notification={{ ...entry(1), created_at: createdAt }} />
                <CommentDatePassed date={createdAt} />
            </>
        )

        const title = screen.getByText("Результат модерации манги")
        const time = title.parentElement!.querySelector("time")
        expect(time).toHaveTextContent("5 минут назад")
        expect(time).toHaveAttribute("datetime", createdAt)
        expect(screen.getAllByText("5 минут назад")).toHaveLength(2)
    } finally {
        now.mockRestore()
    }
})


test("the initial unread count comes from the authenticated backend profile", () => {
    const store = createStore()
    const backendProfile = { ...profile, unread_notifications_count: 7 }

    render(
        <Provider store={store}>
            <AuthProfileProvider profile={backendProfile}>
                <span>Профиль загружен</span>
            </AuthProfileProvider>
        </Provider>
    )

    expect(store.getState().auth.authProfile.profile.profile?.unread_notifications_count).toBe(7)
})


test("initial loading and pagination each show exactly one spinner", async () => {
    mockUseActualInfiniteScroll = true
    const originalObserver = Object.getOwnPropertyDescriptor(globalThis, "IntersectionObserver")
    let intersect!: IntersectionObserverCallback
    Object.defineProperty(globalThis, "IntersectionObserver", {
        configurable: true,
        writable: true,
        value: jest.fn().mockImplementation(callback => {
            intersect = callback
            return { observe: jest.fn(), unobserve: jest.fn(), disconnect: jest.fn() }
        })
    })

    let resolveFirst!: (value: ReturnType<typeof page>) => void
    let resolveNext!: (value: ReturnType<typeof page>) => void
    jest.mocked(api.list)
        .mockReturnValueOnce(new Promise(resolve => { resolveFirst = resolve }))
        .mockReturnValueOnce(new Promise(resolve => { resolveNext = resolve }))

    try {
        const store = createStore()
        const view = render(<Provider store={store}><NotificationsPage desktop /></Provider>)
        expect(screen.getAllByRole("progressbar")).toHaveLength(1)

        await act(async () => { resolveFirst(page([entry(1), entry(2)], 1, 21)) })
        expect(screen.queryByRole("progressbar")).not.toBeInTheDocument()

        act(() => {
            intersect([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver)
        })
        expect(api.list).toHaveBeenLastCalledWith(2, 20)
        expect(screen.getAllByRole("progressbar")).toHaveLength(1)

        await act(async () => { resolveNext(page([entry(3)], 2, 21)) })
        expect(screen.getByText("Сообщение 3")).toBeInTheDocument()
        expect(screen.queryByRole("progressbar")).not.toBeInTheDocument()
        view.unmount()
    } finally {
        if (originalObserver)
            Object.defineProperty(globalThis, "IntersectionObserver", originalObserver)
        else
            Reflect.deleteProperty(globalThis, "IntersectionObserver")
    }
})
