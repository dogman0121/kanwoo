import { render, screen } from "@testing-library/react"
import { headers } from "next/headers"
import StudioLayout from "@/app/(default-layout)/studio/layout"

jest.mock("next/headers", () => ({ headers: jest.fn() }))

test.each(["mobile", "desktop"])("Studio renders the correct page for %s", async device => {
    jest.mocked(headers).mockResolvedValue(new Headers({ "X-Device-Type": device }))
    render(await StudioLayout({ children: <p>Панель студии</p> }))

    if (device === "mobile") {
        expect(screen.getByRole("heading", { name: "Студия доступна на компьютере" })).toBeTruthy()
        expect(screen.getByRole("link", { name: "На главную" }).getAttribute("href")).toBe("/")
        expect(screen.queryByText("Панель студии")).toBeNull()
    } else {
        expect(screen.getByText("Панель студии")).toBeTruthy()
        expect(screen.queryByRole("heading", { name: "Студия доступна на компьютере" })).toBeNull()
    }
})
