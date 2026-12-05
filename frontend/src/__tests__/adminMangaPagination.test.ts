import { configureStore } from "@reduxjs/toolkit"
import { adminClientApi } from "@/features/admin/api/client.api"
import adminMangaReducer, {
    loadManga,
    loadMangaList,
    loadNextMangaPage,
    selectAdminMangaDetail,
    selectAdminMangaList,
} from "@/features/admin/states/manga.slice"
import type AdminManga from "@/types/admin/manga/manga"

const createStore = () => configureStore({ reducer: { adminManga: adminMangaReducer } })
const manga = (id: number, slug = String(id)) => ({ id, slug }) as AdminManga
const mangaPage = (page: number, ids: number[]) => ({
    data: ids.map(id => manga(id)),
    pagination: { page, per_page: 2, total_count: 4 },
    context: null,
    metadata: null,
    permission: null,
})

function deferred<T>() {
    let resolve!: (value: T) => void
    const promise = new Promise<T>(done => { resolve = done })
    return { promise, resolve }
}

afterEach(() => jest.restoreAllMocks())

test("appends the next page, skips duplicate IDs and clears loading", async () => {
    const getList = jest.spyOn(adminClientApi, "getMangaList")
        .mockResolvedValueOnce(mangaPage(1, [1, 2]))
        .mockResolvedValueOnce(mangaPage(2, [2, 3]))
    const store = createStore()

    await store.dispatch(loadMangaList()).unwrap()
    await store.dispatch(loadNextMangaPage()).unwrap()

    expect(getList).toHaveBeenLastCalledWith("", 2, [], expect.any(AbortSignal))
    expect(selectAdminMangaList(store.getState())).toMatchObject({
        loading: false,
        failed: false,
        entity: { data: [manga(1), manga(2), manga(3)], pagination: { page: 2 } },
    })
})

test("keeps loaded items and retries the same page after an error", async () => {
    const getList = jest.spyOn(adminClientApi, "getMangaList")
        .mockResolvedValueOnce(mangaPage(1, [1, 2]))
        .mockRejectedValueOnce(new Error("network"))
        .mockResolvedValueOnce(mangaPage(2, [3, 4]))
    const store = createStore()

    await store.dispatch(loadMangaList()).unwrap()
    await expect(store.dispatch(loadNextMangaPage()).unwrap()).rejects.toMatchObject({ message: "network" })
    expect(selectAdminMangaList(store.getState())).toMatchObject({
        loading: false,
        failed: true,
        entity: { data: [manga(1), manga(2)], pagination: { page: 1 } },
    })

    await store.dispatch(loadNextMangaPage()).unwrap()
    expect(getList.mock.calls.map(([, page]) => page)).toEqual([1, 2, 2])
    expect(selectAdminMangaList(store.getState())).toMatchObject({
        loading: false,
        failed: false,
        entity: { data: [manga(1), manga(2), manga(3), manga(4)], pagination: { page: 2 } },
    })
})

test("switching filters aborts pagination and ignores the stale page", async () => {
    const oldPage = deferred<ReturnType<typeof mangaPage>>()
    const filteredPage = deferred<ReturnType<typeof mangaPage>>()
    const getList = jest.spyOn(adminClientApi, "getMangaList")
        .mockResolvedValueOnce(mangaPage(1, [1, 2]))
        .mockReturnValueOnce(oldPage.promise)
        .mockReturnValueOnce(filteredPage.promise)
    const store = createStore()

    await store.dispatch(loadMangaList()).unwrap()
    const next = store.dispatch(loadNextMangaPage())
    const filtered = store.dispatch(loadMangaList({
        term: "другое",
        page: 1,
        moderation: { approved: true, rejected: false, waiting: false },
    }))

    expect(getList.mock.calls[1][3]?.aborted).toBe(true)
    expect(await next).toMatchObject({ meta: { aborted: true } })
    expect(selectAdminMangaList(store.getState())).toMatchObject({ loading: true, failed: false })

    filteredPage.resolve(mangaPage(1, [5, 6]))
    await filtered.unwrap()
    oldPage.resolve(mangaPage(2, [3, 4]))
    await oldPage.promise

    expect(getList).toHaveBeenLastCalledWith("другое", 1, ["1"], expect.any(AbortSignal))
    expect(selectAdminMangaList(store.getState())).toMatchObject({
        loading: false,
        failed: false,
        entity: { data: [manga(5), manga(6)], pagination: { page: 1 } },
    })
})

test("opening another manga aborts the previous detail request", async () => {
    const oldDetail = deferred<Awaited<ReturnType<typeof adminClientApi.getManga>>>()
    const detailResponse = { data: manga(2, "second"), context: null, metadata: null, permission: null, pagination: null }
    const getManga = jest.spyOn(adminClientApi, "getManga")
        .mockReturnValueOnce(oldDetail.promise)
        .mockResolvedValueOnce(detailResponse)
    const store = createStore()

    const first = store.dispatch(loadManga("first"))
    await store.dispatch(loadManga("second")).unwrap()
    expect(getManga.mock.calls[0][1]?.aborted).toBe(true)
    expect(await first).toMatchObject({ meta: { aborted: true } })

    oldDetail.resolve({ ...detailResponse, data: manga(1, "first") })
    await oldDetail.promise
    expect(selectAdminMangaDetail(store.getState()).entity?.data.slug).toBe("second")
})
