import { configureStore } from "@reduxjs/toolkit"
import reducer, { updateMangaInfo } from "@/features/studio/states/manga/page.slice"
import { studioClientAPI } from "@/features/studio/api/client.api"
import type { MangaUpdateInfoFormSchema } from "@/features/studio/forms/UpdateMangaInfoForm"

jest.mock("@/features/studio/api/client.api", () => ({
    studioClientAPI: { updateManga: jest.fn() },
}))

const updateManga = jest.mocked(studioClientAPI.updateManga)

beforeEach(() => {
    updateManga.mockReset()
    updateManga.mockResolvedValue({ data: {} } as Awaited<ReturnType<typeof studioClientAPI.updateManga>>)
})

test.each([
    { translations: [{ lang_id: 2, name: "Second" }, { lang_id: 1, name: "Первое" }] },
    { translations: [] },
])("Studio sends translations in backend format: %j", async ({ translations }) => {
    const form: MangaUpdateInfoFormSchema = {
        name: "Manga", slug: "manga", description: "", year: 2026,
        privacyId: 1, typeId: 1, statusId: 1, adultId: 1, genresIds: [],
        nameTranslations: translations,
        poster: null, background: null, promoName: null, promoLogo: null, promoBackground: null,
    }
    const store = configureStore({ reducer })

    const result = await store.dispatch(updateMangaInfo({ slug: "manga", form }))

    expect(updateMangaInfo.fulfilled.match(result)).toBe(true)
    expect(updateManga).toHaveBeenCalledTimes(1)
    const [slug, request] = updateManga.mock.calls[0]
    expect(slug).toBe("manga")
    expect(JSON.parse(request.get("data") as string).name_translations).toEqual(
        translations.map(({ lang_id, name }) => ({ lang: lang_id, name })),
    )
})
