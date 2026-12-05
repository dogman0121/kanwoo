import { fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react"
import { useForm, useWatch } from "react-hook-form"
import CreateMangaForm, { useCreateMangaForm as useAdminCreateForm, type CreateMangaFormSchema } from "@/features/admin/forms/CreateMangaForm"
import { useCreateMangaForm as useStudioCreateForm } from "@/features/studio/forms/CreateMangaForm"
import type Meta from "@/types/meta"

let mockMeta: Meta | null = null

jest.mock("@/lib/state/hooks", () => ({
    useAppSelector: () => mockMeta,
    useAppDispatch: () => jest.fn(),
}))
jest.mock("next/navigation", () => ({ useRouter: () => ({ replace: jest.fn() }) }))
jest.mock("@/components/ImageCropperDialog", () => () => null)
jest.mock("uuid", () => ({ v4: () => "test-id" }))

afterEach(() => {
    mockMeta = null
})

test("Admin and Studio prefill the actual lookup entries and the 2026 year", () => {
    mockMeta = {
        manga: {
            types: [{ id: 1, name: "манга" }, { id: 7, name: "нет" }],
            statuses: [{ id: 1, name: "выходит" }, { id: 9, name: "нет" }],
            adults: [],
            genres: [],
        },
        main: { languages: [], privacies: [] },
    }

    const { result } = renderHook(() => {
        const admin = useAdminCreateForm()
        const studio = useStudioCreateForm()
        const adminValues = useWatch({ control: admin.control })
        return { adminValues, studioValues: studio.getValues() }
    })

    expect(result.current.adminValues).toMatchObject({ type: 7, status: 9, year: 2026 })
    expect(result.current.studioValues).toMatchObject({ typeId: 7, statusId: 9, year: 2026 })
})

function MangaFormTest({ editing, onSubmit }: {
    editing: boolean
    onSubmit: (data: CreateMangaFormSchema) => void
}) {
    const form = useForm<CreateMangaFormSchema>({
        defaultValues: {
            name: "Манга",
            slug: "",
            description: "",
            type: "",
            status: "",
            adult: "",
            year: "",
            privacy: 1,
            genres: [],
            name_translations: [],
            author: null,
            poster: null,
            background: null,
            promo_name: null,
            promo_logo: null,
            promo_background: null,
        },
    })

    return (
        <CreateMangaForm
            id="manga-form"
            control={form.control}
            submit={form.handleSubmit(values => onSubmit(values))}
            searchProfiles={async () => []}
            editing={editing}
            isSubmitting={false}
            isValid
            isDirty={form.formState.isDirty}
        />
    )
}

test("places promo uploads after the background and all other fields", () => {
    const { container } = render(<MangaFormTest editing={false} onSubmit={jest.fn()} />)
    const form = container.querySelector("form")!
    const promoFields = [screen.getByText("Промо название"), screen.getByText("Промо лого"), screen.getByText("Промо фон")]

    expect(promoFields.map(field => field.closest("form > *"))).toEqual(Array.from(form.children).slice(-3))
    expect(screen.getByText("Постер").closest("form > *")).toBe(form.firstElementChild)
})

test("submits a numeric or cleared year with an optional slug when creating", async () => {
    const submit = jest.fn()
    const { container } = render(<MangaFormTest editing={false} onSubmit={submit} />)
    const form = container.querySelector("form")!
    const year = screen.getByRole("spinbutton")
    const slug = screen.getByPlaceholderText("Введите тег")

    expect(slug.hasAttribute("required")).toBe(false)
    fireEvent.change(year, { target: { value: "2025" } })
    fireEvent.submit(form)
    await waitFor(() => expect(submit).toHaveBeenLastCalledWith(expect.objectContaining({ year: 2025, slug: "" })))

    fireEvent.change(year, { target: { value: "" } })
    fireEvent.submit(form)
    await waitFor(() => expect(submit).toHaveBeenLastCalledWith(expect.objectContaining({ year: "", slug: "" })))
})

test("keeps the slug required when editing", async () => {
    const submit = jest.fn()
    const { container } = render(<MangaFormTest editing onSubmit={submit} />)

    fireEvent.submit(container.querySelector("form")!)

    expect(await screen.findByText("Введите тег")).toBeTruthy()
    expect(submit).not.toHaveBeenCalled()
})
