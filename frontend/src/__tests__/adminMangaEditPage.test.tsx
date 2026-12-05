import { fireEvent, render, screen, within } from "@testing-library/react"
import EditMangaPage from "@/features/admin/pages/EditMangaPage"

const mockSubmit = jest.fn()
let mockFormState = { isSubmitting: false, isValid: true, isDirty: true }

jest.mock("@/lib/state/hooks", () => ({
    useAppDispatch: () => jest.fn(),
    useAppSelector: () => ({ entity: { data: { slug: "example", name: "Название манги" } } }),
}))

jest.mock("@/features/admin/forms/CreateMangaForm", () => ({
    __esModule: true,
    default: ({ id }: { id: string }) => (
        <form id={id} onSubmit={event => {
            event.preventDefault()
            mockSubmit()
        }} />
    ),
    useCreateMangaForm: () => mockFormState,
}))

afterEach(() => {
    mockFormState = { isSubmitting: false, isValid: true, isDirty: true }
    mockSubmit.mockClear()
})

test("shows breadcrumbs and an outlined cancel link beside Save", () => {
    render(<EditMangaPage slug="example" />)

    const navigation = screen.getByRole("navigation", { name: "Навигация по манге" })
    const breadcrumbs = within(navigation)
    expect(breadcrumbs.getByRole("link", { name: "Манга" }).getAttribute("href")).toBe("/admin/manga")
    expect(breadcrumbs.getByText("Название манги").getAttribute("aria-current")).toBe("page")
    expect(breadcrumbs.queryByRole("link", { name: "Название манги" })).toBeNull()
    expect(navigation.nextElementSibling).toBe(screen.getByRole("heading", { level: 1, name: "Название манги" }))

    const cancel = screen.getByRole("link", { name: "Отмена" })
    const save = screen.getByRole("button", { name: "Сохранить" })
    expect(cancel.getAttribute("href")).toBe("/admin/manga")
    expect(cancel.classList.contains("MuiButton-outlined")).toBe(true)
    expect(cancel.nextElementSibling).toBe(save)

    cancel.addEventListener("click", event => event.preventDefault(), { once: true })
    fireEvent.click(cancel)
    expect(mockSubmit).not.toHaveBeenCalled()
    fireEvent.click(save)
    expect(mockSubmit).toHaveBeenCalledTimes(1)
})

test.each([
    { isValid: true, isDirty: false },
    { isValid: false, isDirty: true },
    { isValid: false, isDirty: false },
])("disables Save for form state %o", ({ isValid, isDirty }) => {
    mockFormState = { isSubmitting: false, isValid, isDirty }

    render(<EditMangaPage slug="example" />)

    const save = screen.getByRole<HTMLButtonElement>("button", { name: "Сохранить" })
    expect(save.disabled).toBe(true)
    fireEvent.click(save)
    expect(mockSubmit).not.toHaveBeenCalled()
})
