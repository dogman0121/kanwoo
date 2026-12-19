import { fireEvent, render, screen } from "@testing-library/react"
import type { ReactNode } from "react"
import SearchModal from "@/features/search/components/SearchModal"
import SearchContext from "@/features/search/context/SearchContext"
import type { Manga } from "@/types/manga"

let mockDevice: string
let mockLoading: boolean

const mockResults = Array.from({ length: 11 }, (_, index) => ({
    id: index,
    slug: `title-${index}`,
    name: `Title ${index}`,
    type: { name: "Manga" },
    year: 2026,
})) as Manga[]

jest.mock("@/lib/state/hooks", () => ({ useAppSelector: () => mockDevice }))
jest.mock("@/components/SuggestMangaDialog", () => () => null)
jest.mock("@/features/search/components/SearchProvider", () => ({
    __esModule: true,
    default: ({ children }: { children: ReactNode }) => {
        const { useContext } = jest.requireActual<typeof import("react")>("react")
        const defaults = useContext(SearchContext)

        return (
            <SearchContext.Provider value={{
                ...defaults, query: "Title", results: mockResults, isLoading: mockLoading,
            }}>
                {children}
            </SearchContext.Provider>
        )
    },
}))

beforeEach(() => {
    mockLoading = false
})

test.each(["mobile", "desktop"])("moves focus through visible search results on %s", device => {
    mockDevice = device
    const onClose = jest.fn()
    render(<SearchModal open onClose={onClose} />)

    const input = screen.getByRole("textbox")
    const links = screen.getAllByRole("link")
    expect(links).toHaveLength(10)

    fireEvent.keyDown(input, { key: "ArrowUp" })
    expect(document.activeElement).toBe(links[9])
    fireEvent.keyDown(links[9], { key: "ArrowDown" })
    expect(document.activeElement).toBe(links[9])

    fireEvent.keyDown(input, { key: "ArrowDown" })
    expect(document.activeElement).toBe(links[0])
    fireEvent.keyDown(links[0], { key: "ArrowUp" })
    expect(document.activeElement).toBe(links[0])
    fireEvent.keyDown(links[0], { key: "ArrowDown" })
    expect(document.activeElement).toBe(links[1])
    expect(links[1].getAttribute("href")).toContain("title-1")

    fireEvent.keyDown(links[1], { key: "Escape" })
    expect(onClose).toHaveBeenCalledTimes(1)
})

test("keeps the input focused while the results load", () => {
    mockDevice = "desktop"
    mockLoading = true
    const onClose = jest.fn()
    render(<SearchModal open onClose={onClose} />)

    const input = screen.getByRole("textbox")
    expect(document.activeElement).toBe(input)
    fireEvent.keyDown(input, { key: "ArrowDown" })
    fireEvent.keyDown(input, { key: "Enter" })
    expect(document.activeElement).toBe(input)
    expect(onClose).not.toHaveBeenCalled()
})
