import { fireEvent, render, screen, within } from "@testing-library/react"
import { ThemeProvider } from "@mui/material"
import theme from "@/constants/themes/main.theme"
import AdminEditLayout from "@/features/admin/components/AdminEditLayout"
import type { AuthProfile } from "@/types/profile"

const mockPush = jest.fn()

jest.mock("next/navigation", () => ({
    usePathname: () => "/admin/manga/example",
    useRouter: () => ({ push: mockPush }),
}))

test("keeps the admin navigation visible and provides no drawer toggle", () => {
    const profile: AuthProfile = {
        id: 1,
        avatar: "",
        slug: "moderator",
        name: "Модератор",
        about: "",
        links: [],
        unread_notifications_count: 0,
        subscribers_count: 0,
        role: 10,
        is_verified: true,
        created_at: "2026-01-01",
    }

    render(
        <ThemeProvider theme={theme}>
            <AdminEditLayout profile={profile}>Редактирование манги</AdminEditLayout>
        </ThemeProvider>
    )

    const navigation = screen.getByRole("navigation", { name: "Разделы админки" })
    const mangaSection = within(navigation).getByRole("button", { name: "Манга" })
    const profilesSection = within(navigation).getByRole("button", { name: "Профили" })
    expect(screen.getAllByRole("button")).toEqual([profilesSection, mangaSection])
    expect(mangaSection.getAttribute("aria-current")).toBe("location")

    fireEvent.click(mangaSection)
    expect(mockPush).toHaveBeenCalledWith("/admin/manga")
    fireEvent.click(profilesSection)
    expect(mockPush).toHaveBeenCalledWith("/admin/profiles")
    fireEvent.keyDown(navigation, { key: "Escape" })
    expect(screen.getByRole("navigation", { name: "Разделы админки" })).toBe(navigation)
})
