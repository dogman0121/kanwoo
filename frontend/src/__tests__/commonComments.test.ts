import { combineReducers, configureStore } from "@reduxjs/toolkit"
import { makeEntityAdapter } from "@/lib/state/common/comments/adapter"
import { makeSlice } from "@/lib/state/common/comments/slice"
import type { CommentsState } from "@/lib/state/common/comments/state"
import { commentsReducer } from "@/features/comment/states/reducer"
import { commentsClientApi } from "@/features/comment/api/client.api"
import { chapterClientApi } from "@/features/chapter/api/client.api"
import { mangaClientApi } from "@/lib/fetch/features/manga/client.api"

jest.mock("@/features/comment/api/client.api")
jest.mock("@/features/chapter/api/client.api")
jest.mock("@/lib/fetch/features/manga/client.api")

const profile = { id: 7, slug: "author", name: "Author", avatar: "" }
const comment = (id: number) => ({ id, text: `Comment ${id}`, creator: profile, created_at: "2026-01-01", up_votes: 0, down_votes: 0, replies_count: 0 })
const response = (ids: number[], more = false) => ({
    data: ids.map(comment), context: ids.map(() => ({ viewer: { vote: null } })),
    metadata: { total_count: 2 }, permission: null,
    pagination: { cursor: { id: ids[ids.length - 1] }, has_more: more, limit: 10 },
})

beforeEach(() => jest.clearAllMocks())

describe.each([
    { type: "post" as const, id: 5, preview: jest.mocked(commentsClientApi.getPreview), get: jest.mocked(commentsClientApi.getComments), send: jest.mocked(commentsClientApi.addComment) },
    { type: "chapter" as const, id: 8, preview: jest.mocked(chapterClientApi.getCommentsPreview), get: jest.mocked(chapterClientApi.getComments), send: jest.mocked(chapterClientApi.addComment) },
    { type: "manga" as const, id: "book", preview: jest.mocked(mangaClientApi.getCommentsPreview), get: jest.mocked(mangaClientApi.getComments), send: jest.mocked(mangaClientApi.addComment) },
])("shared $type comments", ({ type, id, preview, get, send }) => {
    test("preview, pagination, and publication use the shared block and entity stores", async () => {
        const { slice, thunks } = makeSlice("test/comments", makeEntityAdapter(), {
            type,
            selectState: (state: { lists: CommentsState }) => state.lists,
        })
        const store = configureStore({ reducer: combineReducers({ lists: slice.reducer, comments: commentsReducer }) })
        store.dispatch(slice.actions.addBlock(id))
        preview.mockResolvedValueOnce(response([11], true) as never)
        await store.dispatch(thunks.fetchCommentsPreview(id))
        expect(preview).toHaveBeenCalledWith(...(type === "post" ? ["post", id] : [id]))
        expect(store.getState().lists.entities[id].totalCount).toBe(2)

        get.mockResolvedValueOnce(response([11, 10]) as never)
        await store.dispatch(thunks.fetchComments(store.getState().lists.entities[id]))
        expect(get).toHaveBeenCalledWith(...(type === "post" ? ["post", id, { id: 11 }, 10] : [id, { id: 11 }, 10]))
        expect(store.getState().lists.entities[id].commentsIds).toEqual([11, 10])
        expect(store.getState().lists.entities[id].status).toBe("succeeded")
        expect(store.getState().lists.entities[id].hasMore).toBe(false)
        expect(store.getState().comments.threads.entities[10].rootCommentId).toBe(10)

        send.mockResolvedValueOnce({ data: comment(12), context: { viewer: { vote: null } } } as never)
        await store.dispatch(thunks.sendComment({ commentsBlock: store.getState().lists.entities[id], text: "New" }))
        expect(send).toHaveBeenCalledWith(...(type === "post" ? ["post", id, "New"] : [id, "New"]))
        expect(store.getState().lists.entities[id].commentsIds).toEqual([12, 11, 10])
        expect(store.getState().lists.entities[id].totalCount).toBe(3)
        expect(store.getState().comments.comments.entities[12].comment.data.text).toBe("Comment 12")
    })

    test("a failed load can be retried without losing the block", async () => {
        const { slice, thunks } = makeSlice("test/comments", makeEntityAdapter(), {
            type,
            selectState: (state: { lists: CommentsState }) => state.lists,
        })
        const store = configureStore({ reducer: { lists: slice.reducer, comments: commentsReducer } })
        store.dispatch(slice.actions.addBlock(id))
        get.mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(response([11]) as never)
        await store.dispatch(thunks.fetchComments(store.getState().lists.entities[id]))
        expect(store.getState().lists.entities[id].status).toBe("failed")
        expect(store.getState().lists.entities[id].error).toBeTruthy()
        await store.dispatch(thunks.fetchComments(store.getState().lists.entities[id]))
        expect(store.getState().lists.entities[id].status).toBe("succeeded")
        expect(store.getState().lists.entities[id].error).toBeNull()
        expect(store.getState().lists.entities[id].commentsIds).toEqual([11])
    })
})
