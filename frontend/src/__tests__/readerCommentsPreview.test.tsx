import { StrictMode } from "react"
import { act, render, waitFor } from "@testing-library/react"
import { Provider } from "react-redux"
import CommentsPreview from "@/features/reader/components/comments/CommentsPreview"
import { chapterClientApi } from "@/features/chapter/api/client.api"
import { addBlock, fetchCommentsPreview } from "@/features/reader/states/comments/slice"
import { makeStore } from "@/lib/state/store"
import type { Chapter } from "@/types/chapter"

jest.mock("@/features/chapter/api/client.api")
jest.mock("@/features/comment/components/PreviewComment", () => () => null)
jest.mock("@/features/comment/components/ui/CommentInput", () => () => null)

const chapter = { id: 1 } as Chapter
const getPreview = jest.mocked(chapterClientApi.getCommentsPreview)
const response = {
    data: [], context: [], permission: null,
    metadata: { total_count: 0 },
    pagination: { has_more: false, limit: 3, cursor: {} },
}

beforeEach(() => jest.resetAllMocks())

test("preview sends one request during loading and does not reload an empty result", async () => {
    const store = makeStore()
    let resolve!: (value: typeof response) => void
    getPreview.mockReturnValue(new Promise(res => { resolve = res }))
    const view = render(<StrictMode><Provider store={store}><CommentsPreview chapter={chapter} /></Provider></StrictMode>)
    expect(store.getState().reader.comments.entities[chapter.id].status).toBe("loading")
    expect(getPreview).toHaveBeenCalledTimes(1)

    // A second caller must also be blocked while the request is pending.
    await act(async () => { await store.dispatch(fetchCommentsPreview(chapter.id)) })
    view.rerender(<StrictMode><Provider store={store}><CommentsPreview chapter={{ ...chapter }} /></Provider></StrictMode>)
    expect(getPreview).toHaveBeenCalledTimes(1)

    await act(async () => { resolve(response) })
    await waitFor(() => expect(store.getState().reader.comments.entities[chapter.id].status).toBe("succeeded"))
    expect(getPreview).toHaveBeenCalledTimes(1)
})

test("a failed preview stops automatic requests and permits an explicit retry", async () => {
    const store = makeStore()
    getPreview.mockRejectedValueOnce(new Error("Offline")).mockResolvedValue(response)
    render(<Provider store={store}><CommentsPreview chapter={chapter} /></Provider>)
    await waitFor(() => expect(store.getState().reader.comments.entities[chapter.id].status).toBe("failed"))
    expect(getPreview).toHaveBeenCalledTimes(1)

    await act(async () => { await store.dispatch(fetchCommentsPreview(chapter.id)) })
    expect(store.getState().reader.comments.entities[chapter.id].status).toBe("succeeded")
    expect(getPreview).toHaveBeenCalledTimes(2)
})

test("a completed empty preview is not automatically requested again when hasMore is true", () => {
    const store = makeStore()
    store.dispatch(addBlock(chapter.id))
    store.dispatch(fetchCommentsPreview.fulfilled({
        entityId: chapter.id,
        response: { ...response, pagination: { ...response.pagination, has_more: true } },
    }, "preview", chapter.id))
    render(<Provider store={store}><CommentsPreview chapter={chapter} /></Provider>)
    expect(getPreview).not.toHaveBeenCalled()
})
