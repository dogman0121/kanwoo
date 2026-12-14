import { act, fireEvent, render, screen, waitFor } from "@testing-library/react"
import { Provider } from "react-redux"
import { makeStore } from "@/lib/state/store"
import { useAppSelector } from "@/lib/state/hooks"
import CommentsPreview from "@/features/reader/components/comments/CommentsPreview"
import ReaderCommentsPanel from "@/features/reader/components/comments/ReaderCommentsPanel"
import ClickProtectContainer from "@/features/reader/components/ui/ClickProtectContainer"
import ReadingSettings from "@/features/reader/components/reading-settings/ReadingSettings"
import { addBlock, fetchCommentsPreview, selectCommentsBlockById, sendComment } from "@/features/reader/states/comments/slice"
import { closeInput } from "@/features/comment/states/comments/slice"
import { initReader } from "@/features/reader/states/reader/slice"
import { closeCommentsPanel, DrawersEnum, selectOpenedDrawer, selectCommentsInputAutoFocus } from "@/features/reader/states/ui/slice"
import type { Chapter } from "@/types/chapter"
import { setDeviceType } from "@/features/global/states/app/slice"

jest.mock("@/features/comment/components/PreviewComment", () => ({ __esModule: true, default: () => null }))
jest.mock("@/features/comment/components/ThreadComment", () => ({ __esModule: true, default: () => null }))

const chapter = { id: 1, chapter: 1, pages: [] } as unknown as Chapter

function setupComments(deviceType: "mobile" | "desktop", totalCount = 0) {
    const store = makeStore()
    store.dispatch(setDeviceType(deviceType))
    store.dispatch(addBlock(chapter.id))
    store.dispatch(fetchCommentsPreview.fulfilled({
        entityId: chapter.id,
        response: {
            data: [],
            context: [],
            permission: null,
            pagination: { has_more: false, limit: 10, cursor: {} },
            metadata: { total_count: totalCount }
        }
    }, "preview", chapter.id))
    function Panel() {
        const open = useAppSelector(selectOpenedDrawer) === DrawersEnum.Comments
        return <ReaderCommentsPanel chapterId={chapter.id} open={open} onClose={() => store.dispatch(closeCommentsPanel())} />
    }
    render(<Provider store={store}>
        <ClickProtectContainer><CommentsPreview chapter={chapter} /></ClickProtectContainer>
        <Panel />
    </Provider>)
    return store
}

test.each(["mobile", "desktop"] as const)("%s preview opens comments, focuses input only on request, and resets focus on reopen", async deviceType => {
    const store = setupComments(deviceType)
    expect(screen.getAllByText("Нет комментариев").length).toBeGreaterThan(0)
    expect(screen.getByText("0 комментариев")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: /Показать все/i }))
    expect(selectOpenedDrawer(store.getState())).toBe(DrawersEnum.Comments)
    expect(selectCommentsInputAutoFocus(store.getState())).toBe(false)
    expect(screen.queryByRole("textbox")).toBeNull()

    act(() => { store.dispatch(closeCommentsPanel()) })
    await screen.findByRole("button", { name: /Показать все/i })
    fireEvent.click(screen.getAllByText("Введите комментарий")[0])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("textbox")))
    expect(selectCommentsInputAutoFocus(store.getState())).toBe(true)

    act(() => { store.dispatch(closeCommentsPanel()) })
    fireEvent.click(await screen.findByRole("button", { name: /Показать все/i }))
    expect(selectCommentsInputAutoFocus(store.getState())).toBe(false)
    expect(screen.queryByRole("textbox")).toBeNull()
})

test("an empty preview does not show no comments when the total count is positive", () => {
    setupComments("desktop", 5)
    expect(screen.getByText("5 комментариев")).toBeTruthy()
    expect(screen.queryByText("Нет комментариев")).toBeNull()
})

test("show all toggles the comments panel on repeated clicks", () => {
    const store = setupComments("desktop")
    const button = screen.getByRole("button", { name: /Показать все/i })
    fireEvent.click(button)
    expect(selectOpenedDrawer(store.getState())).toBe(DrawersEnum.Comments)
    fireEvent.click(button)
    expect(selectOpenedDrawer(store.getState())).toBeNull()
    expect(selectCommentsInputAutoFocus(store.getState())).toBe(false)
    fireEvent.click(button)
    expect(selectOpenedDrawer(store.getState())).toBe(DrawersEnum.Comments)
})

test("clicking the preview input reopens it after it was collapsed inside the open panel", async () => {
    const store = setupComments("desktop")
    fireEvent.click(screen.getAllByText("Введите комментарий")[0])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("textbox")))
    act(() => { store.dispatch(closeInput()) })
    expect(screen.queryByRole("textbox")).toBeNull()
    fireEvent.click(screen.getAllByText("Введите комментарий")[0])
    await waitFor(() => expect(document.activeElement).toBe(screen.getByRole("textbox")))
})

test("the first sent comment replaces the empty preview and updates the total", () => {
    const store = setupComments("desktop")
    const commentsBlock = selectCommentsBlockById(store.getState(), chapter.id)
    act(() => {
        store.dispatch(sendComment.fulfilled({
            entityId: chapter.id,
            response: { data: { id: 123 } }
        } as Parameters<typeof sendComment.fulfilled>[0], "send", { commentsBlock, text: "First comment" }))
    })
    expect(selectCommentsBlockById(store.getState(), chapter.id).totalCount).toBe(1)
    expect(screen.getByText("1 комментариев")).toBeTruthy()
    expect(screen.queryByText("Нет комментариев")).toBeNull()
})

test("clicking outside the main settings closes them once", () => {
    const store = makeStore()
    store.dispatch(initReader({ chapter: { data: chapter }, pageNumber: 0, procent: 0 }))
    const onClose = jest.fn()
    render(<Provider store={store}><ReadingSettings open onClose={onClose} /></Provider>)
    fireEvent.click(document.querySelector(".MuiBackdrop-root")!)
    expect(onClose).toHaveBeenCalledTimes(1)
})

test("dynamic light can be disabled and saved from reading settings", () => {
    const store = makeStore()
    store.dispatch(initReader({ chapter: { data: chapter }, pageNumber: 0, procent: 0 }))
    render(<Provider store={store}><ReadingSettings open onClose={jest.fn()} /></Provider>)
    const toggle = screen.getByRole("switch", { name: "Динамическое свечение" }) as HTMLInputElement
    expect(toggle.checked).toBe(true)
    fireEvent.click(toggle)
    expect(store.getState().reader.settings.settings.dynamiLightEnabled).toBe(false)
    expect(JSON.parse(localStorage.getItem("reading_settings")!).dynamiLightEnabled).toBe(false)
})

test("speed opens a separate settings view and returns with the updated value", () => {
    const store = makeStore()
    store.dispatch(initReader({ chapter: { data: chapter }, pageNumber: 0, procent: 0 }))
    const onClose = jest.fn()
    render(<Provider store={store}><ReadingSettings open onClose={onClose} /></Provider>)
    expect(screen.queryByRole("slider")).toBeNull()
    fireEvent.click(screen.getByText("Скорость автопрокрутки"))
    expect(screen.queryByRole("slider")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: /Скорость автопрокрутки/ }))
    expect(screen.queryByText("Настройки")).toBeNull()
    fireEvent.click(screen.getByRole("button", { name: "Увеличить скорость" }))
    expect((screen.getByRole("slider") as HTMLInputElement).value).toBe("1.25")
    fireEvent.click(screen.getByRole("button", { name: "Уменьшить скорость" }))
    expect((screen.getByRole("slider") as HTMLInputElement).value).toBe("1")
    for (const speed of ["1.0", "0.5", "0.75", "1.25", "1.5", "2"]) {
        fireEvent.click(screen.getByRole("button", { name: speed }))
        expect((screen.getByRole("slider") as HTMLInputElement).value).toBe(String(Number(speed)))
    }
    expect((screen.getByRole("button", { name: "Увеличить скорость" }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByRole("slider"), { target: { value: "0.25" } })
    expect((screen.getByRole("button", { name: "Уменьшить скорость" }) as HTMLButtonElement).disabled).toBe(true)
    fireEvent.change(screen.getByRole("slider"), { target: { value: "2" } })
    fireEvent.click(screen.getByRole("button", { name: "Вернуться к настройкам" }))
    expect(screen.getByText("Настройки")).toBeTruthy()
    expect(screen.getByText("2×")).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole("button", { name: /Скорость автопрокрутки/ }))
    fireEvent.keyDown(screen.getByRole("slider"), { key: "Escape" })
    expect(screen.getByText("Настройки")).toBeTruthy()
    expect(onClose).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole("button", { name: /Скорость автопрокрутки/ }))
    fireEvent.click(document.querySelector(".MuiBackdrop-root")!)
    expect(screen.getByText("Настройки")).toBeTruthy()
    fireEvent.click(screen.getByRole("button", { name: "Закрыть настройки" }))
    expect(onClose).toHaveBeenCalledTimes(1)
})
