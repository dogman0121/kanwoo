import "@testing-library/jest-dom"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { combineReducers, configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import { progressClientAPI } from "@/features/progress/api/client.api"
import reducer, { deleteHistory, initializeHistoryPage, loadHistory, selectDateHistory, selectDates, selectIsAllSelected, selectIsProgressSelected, setAllSelected, setProgressSelected } from "@/features/progress/states/auth-profile-history-page/slice"
import HistoryList from "@/features/history/components/HistoryList"
import HistoryOptions from "@/features/history/components/HistoryOptions"
import { ReadingProgressContext } from "@/types/reading-progress"
import { formatDate } from "@/components/date-list/format-date"
import UI from "@/app/_components/UI"
import appReducer, { closeSnackbar, selectSnackbarContext, selectSnackbarOpen } from "@/features/global/states/app/slice"

jest.mock("@/features/progress/api/client.api", () => ({ progressClientAPI: {
    getHistory: jest.fn(), deleteHistory: jest.fn()
} }))

jest.mock("@/components/ReportDialog", () => ({ __esModule: true, default: () => null }))
jest.mock("@/components/Share", () => ({ __esModule: true, default: () => null }))
jest.mock("@/features/auth/components/AuthModal", () => ({ __esModule: true, default: () => null }))
jest.mock("@/features/collection/components/CreateDialog", () => ({ __esModule: true, default: () => null }))
jest.mock("@/features/collection/components/MangaAddRemoveDialog", () => ({ __esModule: true, default: () => null }))
jest.mock("@/features/search/components/SearchModal", () => ({ __esModule: true, default: () => null }))

function page(ids = [1, 2], hasMore = false) {
    return {
        data: ids.map(id => ({ id, page: 1, procent: 50, status: "reading" as const,
            created_at: `${id === 3 ? "2026-11-30" : "2026-12-01"}T12:00:00` })),
        context: ids.map(id => ({ manga: { name: `Манга ${id}`, poster: { medium: "/poster.jpg" } },
            chapter: { id: id + 10, chapter: id } }) as ReadingProgressContext),
        pagination: { has_more: hasMore, cursor: { id: ids.at(-1) }, limit: 2 },
        metadata: null, permission: null
    }
}

const createStore = () => configureStore({ reducer: {
    authProfileHistoryPage: reducer,
    global: combineReducers({ app: appReducer })
} })

beforeEach(() => {
    jest.resetAllMocks()
    jest.mocked(progressClientAPI.getHistory).mockResolvedValue(page())
    jest.mocked(progressClientAPI.deleteHistory).mockResolvedValue({ data: null } as never)
})

test("selected deletion removes entries and empty date groups only after success", async () => {
    const store = createStore()
    jest.mocked(progressClientAPI.getHistory).mockResolvedValueOnce(page([1, 2, 3], true))
    await store.dispatch(loadHistory())
    store.dispatch(setProgressSelected({ progressID: 3, selected: true }))
    await store.dispatch(deleteHistory()).unwrap()
    expect(progressClientAPI.deleteHistory).toHaveBeenCalledWith("selected", [3])
    expect(selectDates(store.getState())).toEqual(["2026-12-01"])
    expect(selectDateHistory(store.getState(), "2026-11-30")).toEqual([])
    expect(store.getState().authProfileHistoryPage).toMatchObject({ ids: [1, 2], selectedProgresses: {}, hasMore: true })
})

test("global selection includes later pages and deletes the whole history", async () => {
    const store = createStore()
    jest.mocked(progressClientAPI.getHistory).mockResolvedValueOnce(page([1, 2], true))
        .mockResolvedValueOnce(page([3], true))
    await store.dispatch(loadHistory())
    store.dispatch(setAllSelected(true))
    await store.dispatch(loadHistory({ id: 2 }))
    expect([1, 2, 3].every(id => selectIsProgressSelected(store.getState(), id))).toBe(true)
    await store.dispatch(deleteHistory()).unwrap()
    expect(progressClientAPI.deleteHistory).toHaveBeenCalledWith("all", [])
    expect(store.getState().authProfileHistoryPage).toMatchObject({ ids: [], progressDates: [], hasMore: false, ui: { allSelected: false } })
})

test("unchecking an entry leaves global selection and retains the other loaded selections", async () => {
    const store = createStore()
    await store.dispatch(loadHistory())
    store.dispatch(setAllSelected(true))
    store.dispatch(setProgressSelected({ progressID: 1, selected: false }))
    expect(selectIsProgressSelected(store.getState(), 1)).toBe(false)
    expect(selectIsProgressSelected(store.getState(), 2)).toBe(true)
    await store.dispatch(deleteHistory())
    expect(progressClientAPI.deleteHistory).toHaveBeenCalledWith("selected", [2])
})

test("failed deletion preserves history and selection for retry", async () => {
    const store = createStore()
    await store.dispatch(loadHistory())
    store.dispatch(setAllSelected(true))
    jest.mocked(progressClientAPI.deleteHistory).mockRejectedValueOnce(new Error("network"))
    await store.dispatch(deleteHistory())
    expect(store.getState().authProfileHistoryPage).toMatchObject({ ids: [1, 2], deleting: false, ui: { allSelected: true } })
    expect(selectSnackbarOpen(store.getState())).toBe(true)
    expect(selectSnackbarContext(store.getState())).toEqual({ type: "error", message: "Не удалось удалить историю. Попробуйте ещё раз." })
    await store.dispatch(deleteHistory())
    expect(store.getState().authProfileHistoryPage.ids).toEqual([])
})

test("ignores stale requests after page initialization and deduplicates overlapping pages", async () => {
    const store = createStore()
    let resolve!: (value: ReturnType<typeof page>) => void
    jest.mocked(progressClientAPI.getHistory).mockReturnValueOnce(new Promise(done => { resolve = done }))
    const stale = store.dispatch(loadHistory())
    store.dispatch(initializeHistoryPage())
    resolve(page([3]))
    await stale
    expect(store.getState().authProfileHistoryPage.ids).toEqual([])
    jest.mocked(progressClientAPI.getHistory).mockResolvedValueOnce(page([1, 2], true)).mockResolvedValueOnce(page([2, 3]))
    await store.dispatch(loadHistory())
    await store.dispatch(loadHistory({ id: 2 }))
    expect(selectDateHistory(store.getState(), "2026-12-01").map(entry => entry.progress.id)).toEqual([1, 2])
})

test.each(["load", "delete"])("does not show a snackbar for a stale %s error after leaving history", async operation => {
    const store = createStore()
    if (operation === "delete") {
        await store.dispatch(loadHistory())
        store.dispatch(setAllSelected(true))
    }
    let reject!: (reason: Error) => void
    const response = new Promise<never>((_resolve, fail) => { reject = fail })
    if (operation === "load") jest.mocked(progressClientAPI.getHistory).mockReturnValueOnce(response)
    else jest.mocked(progressClientAPI.deleteHistory).mockReturnValueOnce(response)
    const request = operation === "load" ? store.dispatch(loadHistory()) : store.dispatch(deleteHistory())
    store.dispatch(initializeHistoryPage())
    reject(new Error("network"))
    await request
    expect(selectSnackbarOpen(store.getState())).toBe(false)
})

test("a failed retry reopens the global snackbar after it was dismissed", async () => {
    const store = createStore()
    jest.mocked(progressClientAPI.getHistory).mockRejectedValue(new Error("network"))
    await store.dispatch(loadHistory())
    expect(selectSnackbarContext(store.getState()).type).toBe("error")
    store.dispatch(closeSnackbar())
    expect(selectSnackbarOpen(store.getState())).toBe(false)
    await store.dispatch(loadHistory())
    expect(selectSnackbarOpen(store.getState())).toBe(true)
    expect(store.getState().authProfileHistoryPage).toMatchObject({ loading: false, loadError: true, ids: [] })
})

function renderHistory() {
    const store = createStore()
    render(<Provider store={store}><UI /><HistoryOptions /><HistoryList /></Provider>)
    return store
}

test("groups items with dividers and separate chapter links and checkboxes", async () => {
    jest.mocked(progressClientAPI.getHistory).mockResolvedValue(page([1, 2, 3]))
    const store = renderHistory()
    const link = await screen.findByRole("link", { name: /Манга 1/ })
    expect(link).toHaveAttribute("href", "/chapters/11?")
    expect(within(link).queryByRole("checkbox")).toBeNull()
    const region = screen.getByRole("region", { name: formatDate("2026-12-01") })
    expect(within(region).getAllByRole("link")).toHaveLength(2)
    expect(within(region).getAllByRole("separator")).toHaveLength(1)
    expect(region.querySelectorAll(".MuiPaper-root")).toHaveLength(1)
    expect(screen.getAllByRole("region")).toHaveLength(2)
    fireEvent.click(screen.getByRole("checkbox", { name: "Выбрать все" }))
    screen.getAllByRole("checkbox").forEach(checkbox => expect(checkbox).toBeChecked())
    expect(selectIsAllSelected(store.getState())).toBe(true)
    fireEvent.click(screen.getByRole("checkbox", { name: /Выбрать: Манга 1/ }))
    expect(screen.getByRole("checkbox", { name: "Выбрать все" })).not.toBeChecked()
    expect(selectIsAllSelected(store.getState())).toBe(false)
    expect(screen.getByRole("checkbox", { name: /Выбрать: Манга 1/ })).not.toBeChecked()
    expect(screen.getByRole("checkbox", { name: /Выбрать: Манга 2/ })).toBeChecked()
})

test("date groups start expanded and collapse independently without losing selection", async () => {
    jest.mocked(progressClientAPI.getHistory).mockResolvedValue(page([1, 2, 3]))
    const store = renderHistory()
    await screen.findByRole("link", { name: /Манга 1/ })
    const first = screen.getByRole("button", { name: formatDate("2026-12-01") })
    const second = screen.getByRole("button", { name: formatDate("2026-11-30") })
    expect(first).toHaveAttribute("aria-expanded", "true")
    expect(second).toHaveAttribute("aria-expanded", "true")
    expect(document.getElementById(first.getAttribute("aria-controls")!)).toHaveAttribute("aria-labelledby", first.id)
    fireEvent.click(screen.getByRole("checkbox", { name: /Выбрать: Манга 1/ }))
    fireEvent.click(first)
    expect(first).toHaveAttribute("aria-expanded", "false")
    expect(second).toHaveAttribute("aria-expanded", "true")
    await waitFor(() => expect(screen.queryByRole("link", { name: /Манга 1/ })).toBeNull())
    expect(screen.getByRole("link", { name: /Манга 3/ })).toBeVisible()
    expect(selectIsProgressSelected(store.getState(), 1)).toBe(true)
    fireEvent.click(first)
    expect(first).toHaveAttribute("aria-expanded", "true")
    expect(await screen.findByRole("checkbox", { name: /Выбрать: Манга 1/ })).toBeChecked()
})

test("select all and deletion include records in collapsed groups", async () => {
    jest.mocked(progressClientAPI.getHistory).mockResolvedValue(page([1, 2, 3]))
    renderHistory()
    await screen.findByRole("link", { name: /Манга 1/ })
    const heading = screen.getByRole("button", { name: formatDate("2026-12-01") })
    fireEvent.click(heading)
    await waitFor(() => expect(screen.queryByRole("link", { name: /Манга 1/ })).toBeNull())
    fireEvent.click(screen.getByRole("checkbox", { name: "Выбрать все" }))
    fireEvent.click(heading)
    expect(await screen.findByRole("checkbox", { name: /Выбрать: Манга 1/ })).toBeChecked()
    fireEvent.click(heading)
    fireEvent.click(screen.getByRole("button", { name: "Удалить" }))
    expect(await screen.findByText("У вас нет истории чтения.")).toBeInTheDocument()
    expect(progressClientAPI.deleteHistory).toHaveBeenCalledWith("all", [])
})

test("clicking an item checkbox does not toggle its date group", async () => {
    renderHistory()
    await screen.findByRole("link", { name: /Манга 1/ })
    fireEvent.click(screen.getByRole("checkbox", { name: /Выбрать: Манга 1/ }))
    expect(screen.getByRole("button", { name: formatDate("2026-12-01") })).toHaveAttribute("aria-expanded", "true")
})

test("delete button reports failure, disables repeated actions while pending and retries", async () => {
    let reject!: (reason: Error) => void
    jest.mocked(progressClientAPI.deleteHistory).mockReturnValueOnce(new Promise((_resolve, fail) => { reject = fail }))
    renderHistory()
    await screen.findByRole("link", { name: /Манга 1/ })
    fireEvent.click(screen.getByRole("checkbox", { name: "Выбрать все" }))
    fireEvent.click(screen.getByRole("button", { name: "Удалить" }))
    const deleteButton = screen.getByRole("button", { name: "Удалить" })
    expect(deleteButton).toBeDisabled()
    expect(within(deleteButton).getByRole("progressbar")).toBeInTheDocument()
    screen.getAllByRole("checkbox").forEach(checkbox => expect(checkbox).toBeDisabled())
    fireEvent.click(deleteButton)
    expect(progressClientAPI.deleteHistory).toHaveBeenCalledTimes(1)
    await act(async () => reject(new Error("network")))
    const message = await screen.findByText("Не удалось удалить историю. Попробуйте ещё раз.")
    expect(message.closest(".MuiSnackbar-root")).not.toBeNull()
    expect(screen.queryByRole("alert")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Удалить" }))
    expect(await screen.findByText("У вас нет истории чтения.")).toBeInTheDocument()
    expect(progressClientAPI.deleteHistory).toHaveBeenCalledTimes(2)
})

test("retries failed loading without displaying an empty history", async () => {
    jest.mocked(progressClientAPI.getHistory).mockRejectedValueOnce(new Error("network"))
    renderHistory()
    const message = await screen.findByText("Не удалось загрузить историю. Попробуйте ещё раз.")
    expect(message.closest(".MuiSnackbar-root")).not.toBeNull()
    expect(screen.queryByRole("alert")).toBeNull()
    expect(screen.queryByText("У вас нет истории чтения.")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Повторить загрузку" }))
    expect(await screen.findByRole("link", { name: /Манга 1/ })).toBeInTheDocument()
})

test("deleting the last loaded selection loads the next cursor page", async () => {
    jest.mocked(progressClientAPI.getHistory).mockResolvedValueOnce(page([1], true)).mockResolvedValueOnce(page([2]))
    renderHistory()
    await screen.findByRole("link", { name: /Манга 1/ })
    fireEvent.click(screen.getByRole("checkbox", { name: /Выбрать: Манга 1/ }))
    fireEvent.click(screen.getByRole("button", { name: "Удалить" }))
    expect(await screen.findByRole("link", { name: /Манга 2/ })).toBeInTheDocument()
    await waitFor(() => expect(progressClientAPI.getHistory).toHaveBeenLastCalledWith({ id: 1 }))
})

test("date labels handle yesterday across month and year boundaries", () => {
    expect(formatDate("2026-11-30", new Date(2026, 11, 1))).toMatch(/^Вчера, /)
    expect(formatDate("2025-12-31", new Date(2026, 0, 1))).toMatch(/^Вчера, /)
    expect(formatDate("2026-12-01", new Date(2026, 11, 1))).toMatch(/^Сегодня, /)
    expect(formatDate("2026-11-29", new Date(2026, 11, 1))).not.toMatch(/Сегодня|Вчера/)
})
