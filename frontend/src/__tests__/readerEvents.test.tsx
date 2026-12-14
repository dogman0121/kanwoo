import { act, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react"
import type { Chapter } from "@/types/chapter"
import type Page from "@/types/chapter/page"
import NavigationButtons from "@/features/reader/components/NavigationButtons"
import useReaderNavigation from "@/features/reader/hooks/useReaderNavigation"
import readerUiReducer, { closeChaptersPanel, DrawersEnum, selectAutoScrollRunning, setNavOpen, startAutoScroll, stopAutoScroll, toggleChaptersPanelOpen, toggleCommentsPanelOpen, toggleNavOpen } from "@/features/reader/states/ui/slice"
import useHorizontalScreenHandlers from "@/features/reader/readers/horizontal/hooks/useHorizontalScreenHandlers"
import useVerticalScreenHandlers from "@/features/reader/readers/vertical/hooks/useVerticalScreenHandlers"
import Reader, { ReaderEventsType, type ReaderProps } from "@/features/reader/lib/reader"
import { ReaderMode } from "@/features/types/reader-mode"
import useReader from "@/features/reader/hooks/useReader"
import { readerClientAPI } from "@/features/reader/api/client.api"
import { chapterClientApi } from "@/features/chapter/api/client.api"
import type { ReaderChapter } from "@/features/reader/lib/reader"
import ReadingSessionController from "@/features/reader/lib/session-controller"
import { addChapter, initReader } from "@/features/reader/states/reader/slice"
import usePageMetadata from "@/features/reader/hooks/usePageMetadata"
import { ReadingModeEnum } from "@/features/translations/entities/reading-mode.enum"

const mockInitializeChapter = jest.fn()
const mockReplace = jest.fn()
const mockDispatch = jest.fn()
let mockCurrentChapter: Chapter | undefined

jest.mock("next/navigation", () => ({
    useRouter: () => ({ replace: mockReplace })
}))

jest.mock("@/lib/state/hooks", () => ({
    useAppDispatch: () => mockDispatch,
    useAppSelector: () => mockCurrentChapter
}))

jest.mock("@/features/reader/hooks/useReadingMode", () => ({
    __esModule: true,
    default: () => null
}))

jest.mock("@/features/reader/hooks/useHorizontalCenter", () => ({
    __esModule: true,
    default: () => "50%"
}))

function Navigation({ previous, next, autoScrollEnabled = false, onToggleAutoScroll = jest.fn() }: {
    previous?: number
    next?: number
    autoScrollEnabled?: boolean
    onToggleAutoScroll?: () => void
}) {
    const navigation = useReaderNavigation(previous, next, mockInitializeChapter)
    return (
        <NavigationButtons
            {...navigation}
            autoScrollAvailable
            autoScrollEnabled={autoScrollEnabled}
            onToggleAutoScroll={onToggleAutoScroll}
            onToggleChapters={() => mockDispatch(toggleChaptersPanelOpen())}
        />
    )
}

test("chapter navigation and comments are handled through button callbacks", () => {
    mockInitializeChapter.mockClear()
    mockReplace.mockClear()
    const { rerender } = render(<Navigation next={20} />)

    const previousButton = screen.getByRole<HTMLButtonElement>("button", { name: "Предыдущая глава" })
    const commentsButton = screen.getByRole("button", { name: "Комментарии" })
    const nextButton = screen.getByRole<HTMLButtonElement>("button", { name: "Следующая глава" })
    expect(previousButton.disabled).toBe(true)
    fireEvent.click(previousButton)
    expect(mockInitializeChapter).not.toHaveBeenCalled()
    expect(mockReplace).not.toHaveBeenCalled()

    fireEvent.click(nextButton)
    expect(mockInitializeChapter).toHaveBeenCalledWith(20)
    expect(mockReplace).not.toHaveBeenCalled()
    fireEvent.click(commentsButton)
    expect(mockDispatch).toHaveBeenCalledWith(toggleCommentsPanelOpen())

    rerender(<Navigation previous={10} />)
    expect(nextButton.disabled).toBe(true)
    fireEvent.click(nextButton)
    fireEvent.click(previousButton)
    expect(mockInitializeChapter.mock.calls).toEqual([[20], [10]])
    expect(mockReplace).not.toHaveBeenCalled()
})

test("chapter and auto-scroll buttons call their handlers", () => {
    const onToggleAutoScroll = jest.fn()
    const { rerender } = render(<Navigation onToggleAutoScroll={onToggleAutoScroll} />)

    fireEvent.click(screen.getByRole("button", { name: "Список глав" }))
    expect(mockDispatch).toHaveBeenLastCalledWith(toggleChaptersPanelOpen())

    const autoScrollButton = screen.getByRole("button", { name: "Автопрокрутка", pressed: false })
    fireEvent.click(autoScrollButton)
    expect(onToggleAutoScroll).toHaveBeenCalledTimes(1)

    rerender(<Navigation autoScrollEnabled onToggleAutoScroll={onToggleAutoScroll} />)
    expect(screen.getByRole("button", { name: "Автопрокрутка", pressed: true })).toBe(autoScrollButton)
})

test("opening comments replaces the chapter drawer and its late close keeps comments open", () => {
    const chapters = readerUiReducer(undefined, toggleChaptersPanelOpen())
    expect(chapters.openedDrawer).toBe(DrawersEnum.Chapters)

    const comments = readerUiReducer(chapters, toggleCommentsPanelOpen())
    expect(readerUiReducer(comments, closeChaptersPanel()).openedDrawer).toBe(DrawersEnum.Comments)
})

test.each([setNavOpen(true), toggleNavOpen()])("opening navigation via $type preserves the auto-scroll toggle", action => {
    const closedNavigation = readerUiReducer(undefined, setNavOpen(false))
    const reading = readerUiReducer(closedNavigation, startAutoScroll())
    expect(reading).toMatchObject({ navOpen: false, autoScrollEnabled: true })
    expect(selectAutoScrollRunning({ reader: { ui: reading } })).toBe(true)

    const paused = readerUiReducer(reading, action)
    expect(paused).toMatchObject({ navOpen: true, autoScrollEnabled: true })
    expect(selectAutoScrollRunning({ reader: { ui: paused } })).toBe(false)
    const resumed = readerUiReducer(paused, setNavOpen(false))
    expect(selectAutoScrollRunning({ reader: { ui: resumed } })).toBe(true)

    const stopped = readerUiReducer(paused, stopAutoScroll())
    expect(readerUiReducer(stopped, setNavOpen(false)).autoScrollEnabled).toBe(false)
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
    const fetchChapter = jest.spyOn(readerClientAPI, "getChapter").mockResolvedValue({
        data: chapter,
        context: {} as NonNullable<ReaderChapter["context"]>,
        metadata: null,
        pagination: null,
        permission: null
    })
    const initializeLoader = jest.fn()
    const initializeSession = jest.fn()
    const reader = new Reader({
        pageLoader: { initialize: initializeLoader, destroy: jest.fn() } as unknown as ReaderProps["pageLoader"],
        sessionController: { initialize: initializeSession } as unknown as ReaderProps["sessionController"]
    })
    const onInitialized = jest.fn()
    reader.addEventListener(ReaderEventsType.INITIALIZED, onInitialized)

    const initialization = reader.initializeWithChapterID({ chapterID: chapter.id, mode: ReaderMode.ANONYMUS })
    reader.destroy()
    await initialization
    fetchChapter.mockRestore()

    expect(initializeSession).not.toHaveBeenCalled()
    expect(initializeLoader).not.toHaveBeenCalled()
    expect(onInitialized).not.toHaveBeenCalled()
})

test("initializes from the server chapter and commits a client transition only after initialization", async () => {
    const initialChapter = {
        data: { ...chapter, pages: undefined },
        context: {
            translation: { id: 1, default_reading_mode: { id: ReadingModeEnum.VERTICAL } }
        } as NonNullable<ReaderChapter["context"]>
    }
    const nextChapter = { ...initialChapter, data: { ...initialChapter.data, id: 2 } }
    const fetchMedia = jest.spyOn(chapterClientApi, "getMedia").mockResolvedValue({
        data: { pages, background_color_map: null },
        context: null, metadata: null, pagination: null, permission: null
    })
    let rejectRequest!: (error: Error) => void
    const pendingRequest = new Promise<never>((_, reject) => {
        rejectRequest = reject
    })
    const fetchNextChapter = jest.spyOn(readerClientAPI, "getChapter")
        .mockReturnValueOnce(pendingRequest)
        .mockResolvedValueOnce({ ...nextChapter, metadata: null, pagination: null, permission: null })
    const session = jest.spyOn(ReadingSessionController.prototype, "initialize").mockResolvedValue(null)
    mockReplace.mockClear()
    const previousUrl = window.location.href
    window.history.replaceState(null, "", "/chapters/1?viewport=desktop")
    mockDispatch.mockImplementation(action => {
        if (initReader.match(action)) mockCurrentChapter = action.payload.chapter.data
    })

    try {
        const { result } = renderHook(() => {
            const state = useReader(initialChapter, ReaderMode.ANONYMUS)
            usePageMetadata({ enabled: !!state.reader })
            return state
        })

        await waitFor(() => {
            expect(result.current.reader?.currChapterID).toBe(1)
            expect(result.current.initializing).toBe(false)
        })
        expect(fetchNextChapter).not.toHaveBeenCalled()
        expect(fetchMedia).toHaveBeenCalledWith(1)

        act(() => {
            result.current.initialize(2)
            result.current.initialize(2)
        })
        expect(result.current.initializing).toBe(true)
        expect(result.current.reader?.currChapterID).toBe(1)
        await act(async () => {
            rejectRequest(new Error("unavailable"))
        })
        expect(result.current.initializationFailed).toBe(true)
        expect(result.current.initializing).toBe(false)
        expect(fetchNextChapter).toHaveBeenCalledTimes(1)
        expect(result.current.reader?.currChapterID).toBe(1)
        expect(window.location.pathname).toBe("/chapters/1")

        act(() => result.current.initialize(2))
        await waitFor(() => {
            expect(result.current.reader?.currChapterID).toBe(2)
            expect(result.current.initializing).toBe(false)
        })
        expect(fetchNextChapter.mock.calls).toEqual([[2], [2]])
        expect(window.location.pathname + window.location.search).toBe("/chapters/2?viewport=desktop")
        expect(mockReplace).not.toHaveBeenCalled()
    } finally {
        fetchMedia.mockRestore()
        fetchNextChapter.mockRestore()
        session.mockRestore()
        mockDispatch.mockReset()
        mockCurrentChapter = undefined
        window.history.replaceState(null, "", previousUrl)
    }
})

test("infinite reading loads chapter info and media once before appending", async () => {
    const initialChapter: ReaderChapter = {
        data: { ...chapter, next_chapter_id: 2 },
        context: { translation: { id: 1, default_reading_mode: { id: ReadingModeEnum.VERTICAL } } } as NonNullable<ReaderChapter["context"]>
    }
    const info = jest.spyOn(readerClientAPI, "getChapter").mockResolvedValue({
        data: { ...initialChapter.data, id: 2, pages: undefined },
        context: initialChapter.context!, metadata: null, pagination: null, permission: null
    })
    const media = jest.spyOn(chapterClientApi, "getMedia").mockResolvedValue({
        data: { pages, background_color_map: "AQID" },
        context: null, metadata: null, pagination: null, permission: null
    })
    const session = jest.spyOn(ReadingSessionController.prototype, "initialize").mockResolvedValue(null)
    mockDispatch.mockClear()
    const { result, unmount } = renderHook(() => useReader(initialChapter, ReaderMode.ANONYMUS))
    try {
        await waitFor(() => expect(result.current.reader?.currChapterID).toBe(1))
        await act(async () => {
            const event = { value: { chapter: initialChapter.data } }
            const first = result.current.variantHandlers.onLoadNextChapter!(event)
            const duplicate = result.current.variantHandlers.onLoadNextChapter!(event)
            expect(first).toBe(duplicate)
            await first
        })
        expect(info).toHaveBeenCalledTimes(1)
        expect(media).toHaveBeenCalledWith(2)
        expect(media).toHaveBeenCalledTimes(1)
        const append = mockDispatch.mock.calls.map(([action]) => action).find(addChapter.match)
        expect(append?.payload.data).toMatchObject({ id: 2, pages, background_color_map: "AQID" })
        expect(result.current.reader?.getPageLoader().hasChapter(2)).toBe(true)
    } finally {
        unmount()
        info.mockRestore()
        media.mockRestore()
        session.mockRestore()
    }
})

test.each([[], null])("empty or failed media does not initialize the reader", async mediaPages => {
    const initialChapter: ReaderChapter = { data: { ...chapter, pages: undefined } }
    const media = jest.spyOn(chapterClientApi, "getMedia")
    if (mediaPages === null) media.mockRejectedValue(new Error("unavailable"))
    else media.mockResolvedValue({
        data: { pages: mediaPages, background_color_map: null },
        context: null, metadata: null, pagination: null, permission: null
    })
    const session = jest.spyOn(ReadingSessionController.prototype, "initialize")
    const { result, unmount } = renderHook(() => useReader(initialChapter, ReaderMode.ANONYMUS))
    try {
        await waitFor(() => expect(result.current.initializationFailed).toBe(true))
        expect(result.current.reader).toBeNull()
        expect(session).not.toHaveBeenCalled()
    } finally {
        unmount()
        media.mockRestore()
        session.mockRestore()
    }
})

test("reading session saves both chapters in order across a fast transition", async () => {
    jest.useFakeTimers()
    const update = jest.spyOn(readerClientAPI, "updateSession").mockResolvedValue(
        {} as Awaited<ReturnType<typeof readerClientAPI.updateSession>>
    )
    const session = new ReadingSessionController({})
    session.sessionID = 10
    session.mode = ReaderMode.AUTHORIZED

    try {
        await session.setProgress(1, 4, 1, true)
        await session.setProgress(2, 0, 0)
        await session.setProgress(2, 1, 0.25)
        await jest.advanceTimersByTimeAsync(2000)
        expect(update.mock.calls).toEqual([[10, 1, 4, 1, true], [10, 2, 1, 0.25, false]])
    } finally {
        update.mockRestore()
        jest.useRealTimers()
    }
})
