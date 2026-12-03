import { configureStore } from "@reduxjs/toolkit"
import { studioClientAPI } from "@/features/studio/api/client.api"
import { createChapter, serializeCreateChapter } from "@/features/studio/states/translation/page.slice"
import { serializeUpdateChapter, updateChapter } from "@/features/studio/states/chapter/page.slice"
import type { ChapterUploadStatus } from "@/features/studio/hooks/useChapterUploads"

const existing = {uuid: "existing", name: "page.png", previewLink: "/page.png"}
const uploaded = {
    uuid: "new",
    name: "page.png",
    previewLink: "blob:new",
    file: new File(["image"], "page.png"),
}
const form = {name: " ", chapter: 4, privacyId: 1, isExtra: false, extraNumber: 2}
const uploads: Record<string, ChapterUploadStatus> = {
    new: {state: "ready", dimensions: {width: 800, height: 1200}},
    second: {state: "ready", dimensions: {width: 800, height: 1000}},
}

test("serializes new pages in form order and empty optional fields as null", () => {
    const json = serializeCreateChapter({...form, pages: [uploaded, {...uploaded, uuid: "second"}]}, uploads)

    expect(JSON.parse(json)).toEqual({
        name: null,
        chapter: 4,
        privacy_id: 1,
        extra_number: null,
        pages: [
            {uuid: "new", width: 800, height: 1200},
            {uuid: "second", width: 800, height: 1000},
        ],
    })
})

test("keeps existing UUIDs and serializes uploaded pages in edit order", () => {
    const json = serializeUpdateChapter({...form, name: " Extra ", isExtra: true, extraNumber: 0, pages: [uploaded, existing]}, uploads)

    expect(JSON.parse(json)).toMatchObject({
        name: "Extra",
        extra_number: 0,
        pages: [
            {uuid: "new", is_new: true, width: 800, height: 1200},
            {uuid: "existing", is_new: false},
        ],
    })
})

test("rejects submission when a new page has not finished uploading", () => {
    const data = {...form, pages: [uploaded]}
    expect(() => serializeCreateChapter(data, {})).toThrow("Chapter page upload is incomplete")
    expect(() => serializeUpdateChapter(data, {new: {state: "error"}})).toThrow("Chapter page upload is incomplete")
})

test("chapter thunks derive the idempotency key from the body sent to the API", async () => {
    const store = configureStore({reducer: (state = {}) => state})
    const getIdempotencyKey = jest.fn((_body: string) => "attempt-key")
    const data = {form: {...form, pages: [uploaded]}, uploads, getIdempotencyKey}
    const create = jest.spyOn(studioClientAPI, "createChapter").mockResolvedValue(
        {} as Awaited<ReturnType<typeof studioClientAPI.createChapter>>,
    )
    const update = jest.spyOn(studioClientAPI, "updateChapter").mockResolvedValue(
        {} as Awaited<ReturnType<typeof studioClientAPI.updateChapter>>,
    )

    try {
        await store.dispatch(createChapter({...data, translationId: 7})).unwrap()
        await store.dispatch(updateChapter({...data, chapterId: 4})).unwrap()

        expect(getIdempotencyKey.mock.calls).toEqual([
            [serializeCreateChapter(data.form, uploads)],
            [serializeUpdateChapter(data.form, uploads)],
        ])
        expect(create).toHaveBeenCalledWith(7, getIdempotencyKey.mock.calls[0][0], "attempt-key")
        expect(update).toHaveBeenCalledWith(4, getIdempotencyKey.mock.calls[1][0], "attempt-key")
    } finally {
        create.mockRestore()
        update.mockRestore()
    }
})
