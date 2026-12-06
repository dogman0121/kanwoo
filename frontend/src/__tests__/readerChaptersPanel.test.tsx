import { fireEvent, render, screen, within } from "@testing-library/react"
import { Provider } from "react-redux"
import { setAuthProfile } from "@/features/auth/states/auth-profile/auth-profile.slice"
import { setDeviceType } from "@/features/global/states/app/slice"
import ChapterSection from "@/features/manga/components/ChapterSection"
import { setManga } from "@/features/manga/states/manga-page/page/slice"
import { addManga } from "@/features/manga/states/manga/slice"
import ReaderChaptersPanel from "@/features/reader/components/ReaderChaptersPanel"
import { clearReaderChaptersCache, fetchTranslationChapters, selectReaderTranslationChapters } from "@/features/reader/states/chapters/slice"
import { initReader } from "@/features/reader/states/reader/slice"
import { mangaClientApi } from "@/lib/fetch/features/manga/client.api"
import { translationClientApi } from "@/lib/fetch/features/translation/client.api"
import { makeStore } from "@/lib/state/store"
import type { Chapter, ChapterContext } from "@/types/chapter"
import type { Manga } from "@/types/manga"
import type { Translation } from "@/types/translation"

const mockPush = jest.fn()
jest.mock("next/navigation", () => ({
    useRouter: () => ({ push: mockPush })
}))

jest.mock("@/lib/fetch/features/manga/client.api", () => ({
    mangaClientApi: { getTranslations: jest.fn() }
}))
jest.mock("@/lib/fetch/features/translation/client.api", () => ({
    translationClientApi: { getChapters: jest.fn(), getSubscription: jest.fn(), setSubscription: jest.fn() }
}))

beforeEach(() => {
    jest.resetAllMocks()
})

test.each(["desktop", "mobile"])("%s reader retries chapters and reuses the cache until it unmounts", async deviceType => {
    const translations = [
        { id: 1, owner: { name: "Первая команда", slug: "first-team" }, chapters_count: 1 },
        { id: 2, owner: { name: "Вторая команда", slug: "second-team" }, chapters_count: 2 }
    ]
    const currentChapter = { id: 10, chapter: 1, name: "Текущая глава" }
    const otherChapters = [
        { id: 20, chapter: 2, name: "Вторая глава" },
        { id: 30, chapter: 3, name: "Третья глава" }
    ]
    jest.mocked(mangaClientApi.getTranslations)
        .mockRejectedValueOnce(new Error("Translation request failed"))
        .mockResolvedValueOnce({ data: translations } as Awaited<ReturnType<typeof mangaClientApi.getTranslations>>)
    jest.mocked(translationClientApi.getChapters)
        .mockResolvedValueOnce({ data: [currentChapter] } as Awaited<ReturnType<typeof translationClientApi.getChapters>>)
        .mockRejectedValueOnce(new Error("Request failed"))
        .mockResolvedValueOnce({ data: otherChapters } as Awaited<ReturnType<typeof translationClientApi.getChapters>>)

    const store = makeStore()
    store.dispatch(setDeviceType(deviceType))
    store.dispatch(initReader({
        chapter: {
            data: currentChapter as Chapter,
            context: { manga: { slug: "manga" }, translation: translations[0] } as ChapterContext
        },
        pageNumber: 0,
        procent: 0
    }))
    const onChoose = jest.fn()
    const renderPanel = (open: boolean) => (
        <Provider store={store}>
            <ReaderChaptersPanel open={open} translationId={1} onSelectChapter={onChoose} onClose={jest.fn()} />
        </Provider>
    )
    const { rerender, unmount } = render(renderPanel(true))

    expect(await screen.findByText("Не удалось загрузить переводы")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Обновить" }))
    await screen.findByRole("button", { name: /Текущая глава/ })
    const otherTranslation = await screen.findByRole("button", { name: /Вторая команда/ })
    fireEvent.click(otherTranslation)
    expect(await screen.findByRole("button", { name: "Обновить" })).toBeTruthy()
    expect(screen.queryByRole("button", { name: /Текущая глава/ })).toBeNull()
    expect(onChoose).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole("button", { name: "Обновить" }))
    await screen.findByRole("button", { name: /Вторая глава/ })

    const chapterPanel = document.getElementById(otherTranslation.getAttribute("aria-controls")!)!
    fireEvent.click(within(chapterPanel).getByRole("button", { name: "Сортировать" }))
    const chapterButtons = within(chapterPanel).getAllByRole("button", { name: /глава/ })
    expect(chapterButtons[0].textContent).toContain("Третья глава")
    expect(otherChapters.map(chapter => chapter.id)).toEqual([20, 30])

    fireEvent.click(chapterButtons[0])
    expect(onChoose).toHaveBeenCalledWith(30)

    fireEvent.click(screen.getByRole("button", { name: /Первая команда/ }))
    expect(await screen.findByRole("button", { name: /Текущая глава/ })).toBeTruthy()
    rerender(renderPanel(false))
    rerender(renderPanel(true))
    fireEvent.click(await screen.findByRole("button", { name: /Вторая команда/ }))
    expect(await screen.findByRole("button", { name: /Вторая глава/ })).toBeTruthy()
    expect(mangaClientApi.getTranslations).toHaveBeenCalledTimes(2)
    expect(jest.mocked(translationClientApi.getChapters).mock.calls).toEqual([[1], [2], [2]])
    expect(store.getState().mangaPage.translations.ids).toEqual([])

    unmount()
    expect(store.getState().reader.chapters).toEqual({
        translationsByManga: {}, chaptersByTranslation: {}, subscriptionsByTranslation: {}
    })
})

test("reader without chapter context shows an empty list without requests", () => {
    render(
        <Provider store={makeStore()}>
            <ReaderChaptersPanel open onSelectChapter={jest.fn()} onClose={jest.fn()} />
        </Provider>
    )

    expect(screen.getByText("Нет глав")).toBeTruthy()
    expect(screen.queryByRole("progressbar")).toBeNull()
    expect(mangaClientApi.getTranslations).not.toHaveBeenCalled()
    expect(translationClientApi.getChapters).not.toHaveBeenCalled()
    expect(translationClientApi.getSubscription).not.toHaveBeenCalled()
})

test("reader ignores subscription clicks without an authenticated profile", async () => {
    jest.mocked(translationClientApi.getChapters).mockResolvedValueOnce({
        data: [], context: [], metadata: null, pagination: null, permission: null
    })
    const store = makeStore()
    store.dispatch(initReader({
        chapter: {
            data: { id: 10 } as Chapter,
            context: { manga: { slug: "manga" }, translation: { id: 1, is_official: true } } as ChapterContext
        },
        pageNumber: 0,
        procent: 0
    }))
    render(
        <Provider store={store}>
            <ReaderChaptersPanel open translationId={1} onSelectChapter={jest.fn()} onClose={jest.fn()} />
        </Provider>
    )

    await screen.findByText("Нет глав")
    fireEvent.click(screen.getByRole("button", { name: "Уведомления выкл" }))
    expect(translationClientApi.getSubscription).not.toHaveBeenCalled()
    expect(translationClientApi.setSubscription).not.toHaveBeenCalled()
    expect(screen.queryByRole("alert")).toBeNull()
})

test("reader updates an official translation subscription after confirmation and preserves it on failure", async () => {
    jest.mocked(translationClientApi.getChapters).mockResolvedValueOnce({
        data: [], context: [], metadata: null, pagination: null, permission: null
    })
    jest.mocked(translationClientApi.getSubscription).mockResolvedValueOnce(true)
    const setSubscription = jest.mocked(translationClientApi.setSubscription)
    setSubscription.mockRejectedValueOnce(new Error("Request failed")).mockResolvedValue(undefined)

    const store = makeStore()
    store.dispatch(setAuthProfile({ id: 1 }))
    store.dispatch(initReader({
        chapter: {
            data: { id: 10 } as Chapter,
            context: { manga: { slug: "manga" }, translation: { id: 1, is_official: true } } as ChapterContext
        },
        pageNumber: 0,
        procent: 0
    }))
    render(
        <Provider store={store}>
            <ReaderChaptersPanel open translationId={1} onSelectChapter={jest.fn()} onClose={jest.fn()} />
        </Provider>
    )

    fireEvent.click(await screen.findByRole("button", { name: "Уведомления вкл" }))
    expect((await screen.findByRole("alert")).textContent).toContain("Не удалось изменить подписку")
    fireEvent.click(screen.getByRole("button", { name: "Уведомления вкл" }))
    fireEvent.click(await screen.findByRole("button", { name: "Уведомления выкл" }))
    expect(await screen.findByRole("button", { name: "Уведомления вкл" })).toBeTruthy()
    expect(setSubscription.mock.calls).toEqual([[1, false], [1, false], [1, true]])
})

test("reader cache deduplicates pending requests and ignores responses from before a reset", async () => {
    let releaseFirstRequest = () => {}
    const pending = new Promise<void>(resolve => {
        releaseFirstRequest = resolve
    })
    const getChapters = jest.mocked(translationClientApi.getChapters)
    const emptyResponse = { data: [], context: [], metadata: null, pagination: null, permission: null }
    getChapters
        .mockImplementationOnce(async () => {
            await pending
            return { ...emptyResponse, data: [{ id: 10 } as Chapter] }
        })
        .mockResolvedValueOnce(emptyResponse)

    const store = makeStore()
    const firstRequest = store.dispatch(fetchTranslationChapters(1))
    await store.dispatch(fetchTranslationChapters(1))
    expect(getChapters).toHaveBeenCalledTimes(1)

    store.dispatch(clearReaderChaptersCache())
    await store.dispatch(fetchTranslationChapters(1))
    releaseFirstRequest()
    await firstRequest

    expect(selectReaderTranslationChapters(store.getState(), 1)).toEqual({ status: "loaded", data: [] })
    await store.dispatch(fetchTranslationChapters(1))
    expect(getChapters).toHaveBeenCalledTimes(2)
})

test("the manga page opens chapters after retrying the translation and chapter requests", async () => {
    jest.mocked(mangaClientApi.getTranslations)
        .mockRejectedValueOnce(new Error("Request failed"))
        .mockResolvedValueOnce({
            data: [{ id: 1, is_official: true } as Translation],
            context: [],
            metadata: null,
            pagination: null,
            permission: null
        })
    jest.mocked(translationClientApi.getChapters)
        .mockRejectedValueOnce(new Error("Request failed"))
        .mockResolvedValueOnce({
            data: [{ id: 10, chapter: 1, name: "Первая глава" }]
        } as Awaited<ReturnType<typeof translationClientApi.getChapters>>)

    const store = makeStore()
    store.dispatch(addManga({ data: { id: 1, slug: "manga" } as Manga }))
    store.dispatch(setManga("manga"))
    render(
        <Provider store={store}>
            <ChapterSection />
        </Provider>
    )

    fireEvent.click(await screen.findByRole("button", { name: "Обновить" }))
    await screen.findByRole("button", { name: "Сортировать" })
    fireEvent.click(await screen.findByRole("button", { name: "Обновить" }))
    fireEvent.click(await screen.findByRole("button", { name: /Первая глава/ }))
    expect(mockPush).toHaveBeenCalledWith(expect.stringMatching(/^\/chapters\/10\??$/))
    expect(screen.queryByRole("group", { name: "Переводы" })).toBeNull()
    expect(jest.mocked(translationClientApi.getChapters).mock.calls).toEqual([[1], [1]])
})

test("the manga page shows translations and loads chapters independently for each translation", async () => {
    let releaseFirstRequest = () => {}
    const pending = new Promise<void>(resolve => {
        releaseFirstRequest = resolve
    })
    const responseFields = { context: [], metadata: null, pagination: null, permission: null }
    jest.mocked(mangaClientApi.getTranslations).mockResolvedValueOnce({
        ...responseFields,
        data: [
            { id: 1, owner: { name: "Первая команда", slug: "first-team" }, chapters_count: 1 },
            { id: 2, owner: { name: "Вторая команда", slug: "second-team" }, chapters_count: 1 }
        ] as Translation[]
    })
    const getChapters = jest.mocked(translationClientApi.getChapters)
    getChapters
        .mockImplementationOnce(async () => {
            await pending
            return { ...responseFields, data: [{ id: 10, chapter: 1, name: "Первая глава" } as Chapter] }
        })
        .mockResolvedValueOnce({
            ...responseFields,
            data: [{ id: 20, chapter: 2, name: "Вторая глава" } as Chapter]
        })

    const store = makeStore()
    store.dispatch(addManga({ data: { id: 1, slug: "manga" } as Manga }))
    store.dispatch(setManga("manga"))
    render(
        <Provider store={store}>
            <ChapterSection />
        </Provider>
    )

    const firstTranslation = await screen.findByRole("button", { name: /Первая команда/ })
    const secondTranslation = screen.getByRole("button", { name: /Вторая команда/ })
    const firstPanel = document.getElementById(firstTranslation.getAttribute("aria-controls")!)!
    expect(within(firstPanel).getByRole("progressbar")).toBeTruthy()

    fireEvent.click(secondTranslation)
    expect(await screen.findByRole("button", { name: /Вторая глава/ })).toBeTruthy()
    expect(screen.queryByRole("progressbar")).toBeNull()

    fireEvent.click(firstTranslation)
    expect(within(firstPanel).getByRole("progressbar")).toBeTruthy()
    expect(getChapters.mock.calls).toEqual([[1], [2]])

    releaseFirstRequest()
    expect(await screen.findByRole("button", { name: /Первая глава/ })).toBeTruthy()
    expect(screen.queryByRole("progressbar")).toBeNull()
})
