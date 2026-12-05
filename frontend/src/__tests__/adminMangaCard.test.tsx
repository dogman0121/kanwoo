import { fireEvent, render, screen } from "@testing-library/react"
import MangaCard from "@/features/admin/components/MangaCard"
import { ModerationStatusTypeEnum } from "@/features/admin/types/manga-moderation-status"
import type AdminManga from "@/types/admin/manga/manga"

jest.mock("@/lib/state/hooks", () => ({
    useAppDispatch: () => jest.fn(),
    useAppSelector: () => null,
}))

test("keeps the creator on the left and puts the manga link first among the actions", async () => {
    const date = "2026-01-01"
    const creator = { id: 1, name: "Модератор", slug: "mod", avatar: "", about: "", links: [], created_at: date, subscribers_count: 0 }
    const manga: AdminManga = {
        id: 1,
        slug: "манга",
        name: "Манга",
        description: "",
        poster: { orig: "", large: "", medium: "", small: "", thumbnail: "" },
        background: "",
        type: { id: 1, name: "нет" },
        status: { id: 1, name: "нет" },
        adult: { id: 1, name: "нет" },
        year: 2026,
        genres: [],
        name_translations: [],
        views: 0,
        saves_count: 0,
        promo_name: "",
        promo_logo: "",
        promo_background: "",
        author: null,
        creator,
        privacy: { id: 1, name: "Приватная" },
        moderation_history: [],
        created_at: date,
        updated_ad: date,
        moderation_status: {
            id: 1,
            message: "",
            date,
            created_at: date,
            status_type: { id: ModerationStatusTypeEnum.APPROVED, name: "Одобрено" },
            creator,
        },
    }

    render(<MangaCard manga={manga} />)
    fireEvent.click(screen.getByRole("button", { name: /Манга/ }))

    const link = await screen.findByRole("link", { name: "Перейти к манге" })
    expect(link.getAttribute("href")).toBe(`/admin/manga/${encodeURIComponent(manga.slug)}`)
    const actions = link.parentElement!
    expect(actions.firstElementChild).toBe(link)
    expect(actions.previousElementSibling?.textContent).toContain("Создано:")
    expect(actions.previousElementSibling?.textContent).toContain(creator.name)
    const moderation = screen.getByRole("button", { name: "На модерацию" })
    expect(actions.contains(moderation)).toBe(true)

    fireEvent.mouseOver(link)
    expect((await screen.findByRole("tooltip")).textContent).toBe("Перейти к манге")
})
