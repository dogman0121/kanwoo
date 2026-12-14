import { fireEvent, render, screen } from "@testing-library/react"
import { useState } from "react"
import MainColorInput from "@/features/studio/forms/inputs/MainColorInput"
import { convertDataIntoForm as chapterForm } from "@/features/studio/forms/UpdateChapterInfoForm"
import { convertDataIntoForm as translationForm } from "@/features/studio/forms/UpdateTranslationInfoForm"
import type { Chapter } from "@/features/chapter/types/chapter.type"
import type { StudioTranslation } from "@/features/studio/types/studio-translation.type"

jest.mock("@/features/studio/forms/inputs/ChapterPagesInput", () => ({
    __esModule: true,
    default: () => null,
}))

function ColorForm({initialValue = ""}: {initialValue?: string}) {
    const [value, setValue] = useState(initialValue)
    return <>
        <MainColorInput value={value} onChange={setValue} />
        <output data-testid="color">{value}</output>
    </>
}

test("accepts RGB input and converts it to uppercase RGB hex", () => {
    render(<ColorForm />)

    fireEvent.change(screen.getByRole("textbox", {name: "Основной цвет"}), {target: {value: "rgb(255, 0, 128)"}})

    expect(screen.getByTestId("color").textContent).toBe("#FF0080")
})

test("accepts HEX input and supports clearing an optional color", () => {
    render(<ColorForm initialValue="#112233" />)

    fireEvent.change(screen.getByRole("textbox", {name: "Основной цвет"}), {target: {value: "#aabbcc"}})
    expect(screen.getByTestId("color").textContent).toBe("#AABBCC")

    fireEvent.click(screen.getByRole("button", {name: "Очистить цвет"}))
    expect(screen.getByTestId("color").textContent).toBe("")
    expect((screen.getByRole("textbox", {name: "Основной цвет"}) as HTMLInputElement).value).toBe("")
})

test("edit forms restore the saved manual color and translation privacy", () => {
    const chapter = {name: "Chapter", main_color: "#112233", privacy: {id: 1}} as Chapter
    const translation = {name: "Translation", main_color: "#AABBCC", privacy: {id: 3}} as StudioTranslation

    expect(chapterForm(chapter).mainColor).toBe("#112233")
    expect(translationForm(translation)).toMatchObject({mainColor: "#AABBCC", privacyId: 3})
    expect(chapterForm().mainColor).toBe("")
})
