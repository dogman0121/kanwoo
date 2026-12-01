import { fireEvent, render, renderHook, screen } from "@testing-library/react"
import type { Chapter } from "@/types/chapter"
import type Page from "@/types/chapter/page"
import NavigationButtons from "@/features/reader/components/NavigationButtons"
import useReaderNavigation from "@/features/reader/hooks/useReaderNavigation"
import { toggleCommentsPanelOpen } from "@/features/reader/states/reader.slice"
import useHorizontalScreenHandlers from "@/features/reader/readers/horizontal/hooks/useHorizontalScreenHandlers"
import useVerticalScreenHandlers from "@/features/reader/readers/vertical/hooks/useVerticalScreenHandlers"
import Reader, { ReaderEventsType, type ReaderProps } from "@/features/reader/lib/reader"
import { ReaderMode } from "@/features/types/reader-mode"

const mockReplace = jest.fn()
const mockDispatch = jest.fn()

jest.mock("next/navigation", () => ({
    useRouter: () => ({ replace: mockReplace })
}))

jest.mock("@/lib/state/hooks", () => ({
    useAppDispatch: () => mockDispatch
}))

jest.mock("@/features/reader/hooks/useHorizontalCenter", () => ({
    __esModule: true,
    default: () => "50%"
}))

function Navigation({ previous, next }: { previous?: number, next?: number }) {
    const navigation = useReaderNavigation(previous, next)
    return <NavigationButtons {...navigation} />
}

test("chapter navigation and comments are handled through button callbacks", () => {
    const { rerender } = render(<Navigation next={20} />)

    const [previousButton, commentsButton, nextButton] = screen.getAllByRole<HTMLButtonElement>("button")
    expect(previousButton.disabled).toBe(true)
    fireEvent.click(previousButton)
    expect(mockReplace).not.toHaveBeenCalled()

    fireEvent.click(nextButton)
    expect(mockReplace).toHaveBeenLastCalledWith("/chapters/20?")
    fireEvent.click(commentsButton)
    expect(mockDispatch).toHaveBeenCalledWith(toggleCommentsPanelOpen())

    rerender(<Navigation previous={10} />)
    expect(nextButton.disabled).toBe(true)
    fireEvent.click(nextButton)
    fireEvent.click(previousButton)
    expect(mockReplace.mock.calls).toEqual([["/chapters/20?"], ["/chapters/10?"]])
})

const pages = [{ uuid: "first" }, { uuid: "second" }] as Page[]
const chapter = { id: 1, pages } as Chapter

test("reading modes convert screen callbacks into the reader event contract", () => {
    const callbacks = {
        onProgressChanged: jest.fn(),
        onChapterReadingFinished: jest.fn(),
        onLoadNextChapter: jest.fn()
    }

    const { result: vertical, rerender } = renderHook(
        ({ onProgressChanged }) => useVerticalScreenHandlers([chapter], { ...callbacks, onProgressChanged }),
        { initialProps: { onProgressChanged: callbacks.onProgressChanged } }
    )
    const { result: horizontal } = renderHook(() => useHorizontalScreenHandlers([chapter], callbacks))

    vertical.current.onProgressChanged(0, 1, 25)
    horizontal.current.onPageChanged(0, 1)
    const value = { chapter, chapterIdx: 0, page: pages[1], pageNumber: 1 }
    expect(callbacks.onProgressChanged.mock.calls).toEqual([
        [{ value: { ...value, procent: 25 } }],
        [{ value: { ...value, procent: 0.5 } }]
    ])

    vertical.current.onChapterEnd(chapter)
    horizontal.current.onChapterFinished(chapter)
    vertical.current.onLoadNextChapter(chapter)
    horizontal.current.onLoadNextChapter(chapter)
    const chapterEvents = [[{ value: { chapter } }], [{ value: { chapter } }]]
    expect(callbacks.onChapterReadingFinished.mock.calls).toEqual(chapterEvents)
    expect(callbacks.onLoadNextChapter.mock.calls).toEqual(chapterEvents)

    const newCallback = jest.fn()
    rerender({ onProgressChanged: newCallback })
    vertical.current.onProgressChanged(0, 1, 30)
    expect(newCallback).toHaveBeenCalledWith({ value: { ...value, procent: 30 } })
})

test("a destroyed reader skips chapter setup when an in-flight fetch completes", async () => {
    const initializeLoader = jest.fn()
    const initializeSession = jest.fn()
    const reader = new Reader({
        pageLoader: { initialize: initializeLoader, destroy: jest.fn() } as unknown as ReaderProps["pageLoader"],
        sessionController: { initialize: initializeSession } as unknown as ReaderProps["sessionController"]
    })
    jest.spyOn(reader, "_fetchChapter").mockResolvedValue({
        data: chapter
    } as Awaited<ReturnType<Reader["_fetchChapter"]>>)
    const onInitialized = jest.fn()
    reader.addEventListener(ReaderEventsType.INITIALIZED, onInitialized)

    const initialization = reader.initialize({ chapterID: chapter.id, mode: ReaderMode.ANONYMUS })
    reader.destroy()
    await initialization

    expect(initializeSession).not.toHaveBeenCalled()
    expect(initializeLoader).not.toHaveBeenCalled()
    expect(onInitialized).not.toHaveBeenCalled()
})
