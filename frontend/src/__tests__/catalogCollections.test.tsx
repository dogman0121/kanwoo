import "@testing-library/jest-dom"
import { act, createEvent, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { Provider } from "react-redux"
import MangaResults from "@/features/catalog/components/MangaResults"
import MangaAddRemoveDialog from "@/features/collection/components/MangaAddRemoveDialog"
import MangaMobilePage from "@/features/manga/pages/MangaMobilePage"
import { setAuthProfile } from "@/features/auth/states/auth-profile/auth-profile.slice"
import { selectCollectionsLoadStatus } from "@/features/auth/states/auth-profile/collections.slice"
import {
    closeCollectionDialog,
    openCollectionDialog,
    selectAuthSnackbarOpen,
    selectCollectionDialogContext,
    selectCollectionDialogOpen,
    setDeviceType,
} from "@/features/global/states/app/slice"
import { clientFetch } from "@/lib/fetch/client-fetch.util"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { makeStore } from "@/lib/state/store"
import type { Manga } from "@/types/manga"
import type { AuthProfile } from "@/types/profile"
import type { ReadingProgress } from "@/types/reading-progress"

const manga = {
    id: 17,
    slug: "catalog-title",
    name: "Манга из каталога",
    type: { name: "Манга" },
    status: { name: "Выходит" },
    year: 2026,
}

jest.mock("@/features/search/hooks/useSearch", () => () => ({ results: [manga] }))
jest.mock("@/features/manga/components/mobile/Header", () => () => null)
jest.mock("@/features/manga/components/mobile/MobileSections", () => () => null)
jest.mock("next/navigation", () => ({ useRouter: () => ({ push: jest.fn() }) }))
jest.mock("@/lib/fetch/client-fetch.util", () => ({
    clientFetch: { get: jest.fn(), post: jest.fn() },
}))

const get = jest.mocked(clientFetch.get)
const collectionRequests = () => get.mock.calls.filter(([url]) => url === "/collections")
const emptyCollections = { data: [], metadata: null, pagination: null, context: [], permission: null }

function CollectionDialog() {
    const dispatch = useAppDispatch()
    const open = useAppSelector(selectCollectionDialogOpen)
    const context = useAppSelector(selectCollectionDialogContext)
    return <MangaAddRemoveDialog open={open} context={context} onClose={() => dispatch(closeCollectionDialog())} />
}

function mount(device: "mobile" | "desktop", authorized = false) {
    const store = makeStore()
    store.dispatch(setDeviceType(device))
    store.dispatch(setAuthProfile(authorized ? { id: 8 } as AuthProfile : null))
    render(
        <Provider store={store}>
            <MangaResults />
            <CollectionDialog />
        </Provider>,
    )
    return store
}

async function clickSave(device: "mobile" | "desktop") {
    const result = screen.getByRole("link", { name: /Манга из каталога/ })

    if (device === "mobile") {
        const press = createEvent.pointerDown(result)
        Object.defineProperties(press, { isPrimary: { value: true }, pointerType: { value: "touch" } })
        fireEvent(result, press)
        fireEvent.contextMenu(result)
    } else {
        fireEvent.mouseEnter(result)
    }

    fireEvent.click(await screen.findByRole("button", { name: "Сохранить" }))
}

beforeEach(() => {
    get.mockReset()
    get.mockRejectedValue(new Error("Request failed"))
})

test.each([true, false])("mobile manga save opens collections only when authorized (%s)", async authorized => {
    Object.defineProperty(navigator, "sendBeacon", { configurable: true, value: jest.fn() })
    get.mockResolvedValueOnce({ ...emptyCollections, data: { start_type: "start" } })
    const collection = { id: 5, name: "Избранное", manga_count: 0, privacy: { name: "Личная" } }
    get.mockResolvedValueOnce({ ...emptyCollections, data: [collection] })
    const post = jest.mocked(clientFetch.post)
    post.mockClear()
    post.mockResolvedValueOnce({ ...emptyCollections, data: { success: true } })
    const store = makeStore()
    store.dispatch(setDeviceType("mobile"))
    store.dispatch(setAuthProfile(authorized ? { id: 8 } as AuthProfile : null))
    render(
        <Provider store={store}>
            <MangaMobilePage
                manga={{
                    data: { ...manga, stats: { views: 0, saves: 0, comments: 0 } } as Manga,
                    context: { viewer: { collections: [] } },
                }}
                readingProgress={{ data: {} as ReadingProgress }}
            />
            <CollectionDialog />
        </Provider>,
    )

    const readButton = await screen.findByRole("button", { name: "Читать" })
    const saveButton = screen.getByRole("button", { name: "Сохранить" })
    expect(readButton.nextElementSibling).toBe(saveButton)
    fireEvent.click(saveButton)

    expect(selectAuthSnackbarOpen(store.getState())).toBe(!authorized)
    if (authorized) {
        expect(selectCollectionDialogContext(store.getState()).mangaId).toBe(manga.id)
        expect(await screen.findByRole("heading", { name: "Выберите коллекцию" })).toBeVisible()
        const checkbox = await screen.findByRole("checkbox")
        expect(checkbox).not.toBeChecked()
        fireEvent.click(screen.getByText(collection.name))
        await waitFor(() => expect(checkbox).toBeChecked())
        expect(post).toHaveBeenCalledWith(
            `/collections/${collection.id}/manga`,
            { body: JSON.stringify({ manga_id: manga.id }) },
            { use_json: true },
        )
    } else {
        expect(selectCollectionDialogOpen(store.getState())).toBe(false)
        expect(collectionRequests()).toHaveLength(0)
    }
})

test.each(["mobile", "desktop"] as const)("guest save in the %s catalog shows the auth snackbar without opening collections", async device => {
    const store = mount(device)

    await clickSave(device)

    expect(selectAuthSnackbarOpen(store.getState())).toBe(true)
    expect(selectCollectionDialogOpen(store.getState())).toBe(false)
    expect(selectCollectionDialogContext(store.getState()).mangaId).toBe(0)
    expect(collectionRequests()).toHaveLength(0)

    if (device === "mobile") {
        await waitFor(() => expect(screen.queryByRole("button", { name: "Сохранить" })).toBeNull())
    }
})

test("opening the collection dialog directly as a guest closes it without loading collections", () => {
    const store = mount("desktop")

    act(() => { store.dispatch(openCollectionDialog({ mangaId: manga.id })) })

    expect(selectAuthSnackbarOpen(store.getState())).toBe(true)
    expect(selectCollectionDialogOpen(store.getState())).toBe(false)
    expect(screen.queryByRole("heading", { name: "Выберите коллекцию" })).toBeNull()
    expect(collectionRequests()).toHaveLength(0)
})

test("a failed catalog collection request retries only when the dialog is reopened", async () => {
    const store = mount("desktop", true)
    await clickSave("desktop")

    expect(selectCollectionDialogContext(store.getState()).mangaId).toBe(manga.id)
    expect(selectAuthSnackbarOpen(store.getState())).toBe(false)
    expect(await screen.findByRole("alert")).toHaveTextContent("Не удалось загрузить коллекции.")
    expect(collectionRequests()).toHaveLength(1)

    act(() => { store.dispatch(closeCollectionDialog()) })
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Выберите коллекцию" })).toBeNull())
    get.mockResolvedValueOnce(emptyCollections)
    fireEvent.click(await screen.findByRole("button", { name: "Сохранить" }))

    await waitFor(() => expect(selectCollectionsLoadStatus(store.getState())).toBe("loaded"))
    expect(screen.queryByRole("alert")).toBeNull()
    expect(collectionRequests()).toHaveLength(2)
})

test("reopening the collection dialog during a load shares the pending request", async () => {
    let finishRequest!: (response: typeof emptyCollections) => void
    get.mockReturnValueOnce(new Promise(resolve => { finishRequest = resolve }))
    const store = mount("mobile", true)
    const open = () => act(() => { store.dispatch(openCollectionDialog({ mangaId: manga.id })) })

    open()
    act(() => { store.dispatch(closeCollectionDialog()) })
    open()

    expect(screen.getByRole("progressbar")).toBeTruthy()
    expect(collectionRequests()).toHaveLength(1)
    await act(async () => { finishRequest(emptyCollections) })
    expect(selectCollectionsLoadStatus(store.getState())).toBe("loaded")
})
