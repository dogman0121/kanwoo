import { act, fireEvent, render, screen } from "@testing-library/react"
import { Provider } from "react-redux"
import CommentsList from "@/features/comment/components/CommentsList"
import PostDiscussion from "@/features/post/components/PostDiscussion"
import PostActions from "@/features/post/components/PostActions"
import { commentsClientApi } from "@/features/comment/api/client.api"
import { setDeviceType } from "@/features/global/states/app/slice"
import { receiveHomePosts } from "@/features/post/states/slice"
import { makeStore } from "@/lib/state/store"

jest.mock("@/features/comment/api/client.api", () => ({ commentsClientApi: { getComments: jest.fn() } }))
jest.mock("@/features/comment/components/ThreadComment", () => ({
    __esModule: true, default: ({ threadId }: { threadId: number }) => <div>Комментарий {threadId}</div>,
}))

const api = jest.mocked(commentsClientApi)
const creator = { id: 1, slug: "author", name: "Автор", avatar: "", about: "", links: [], created_at: "2026-01-01", subscribers_count: 0 }
const post = { id: 7, text: "Публикация", creator, created_at: "2026-01-01", likes_count: 0, dislikes_count: 0, comments_count: 2 }
const page = (commentIds: number[], hasMore: boolean) => ({
    data: commentIds.map(id => ({ id, text: "Комментарий", creator, created_at: "2026-01-01", replies_count: 0, up_votes: 0, down_votes: 0 })),
    context: commentIds.map(() => ({ viewer: { vote: null } })), metadata: null, permission: null,
    pagination: { cursor: { id: commentIds.at(-1) ?? 0 }, limit: 10, has_more: hasMore },
})
type ObserverRecord = { intersect: (visible?: boolean) => void, disconnect: jest.Mock, disconnected: boolean }
let observers: ObserverRecord[]
const originalObserver = globalThis.IntersectionObserver
beforeEach(() => {
    jest.resetAllMocks()
    observers = []
    globalThis.IntersectionObserver = jest.fn().mockImplementation((callback: IntersectionObserverCallback) => {
        const record: ObserverRecord = {
            intersect: visible => callback([{ isIntersecting: visible ?? true } as IntersectionObserverEntry], observer),
            disconnect: jest.fn(() => { record.disconnected = true }), disconnected: false,
        }
        const observer = { observe: jest.fn(), unobserve: jest.fn(), takeRecords: jest.fn(), disconnect: record.disconnect, root: null, rootMargin: "0px", thresholds: [0] }
        observers.push(record)
        return observer
    })
})
afterAll(() => { globalThis.IntersectionObserver = originalObserver })
function intersectLatest() {
    const observer = observers.filter(item => !item.disconnected).at(-1)
    if (!observer) throw new Error("No active pagination observer")
    observer.intersect()
}

test.each(["desktop", "mobile"] as const)("%s: сохраняет комментарии при догрузке, ошибке и повторе", async device => {
    // Подготовка.
    const store = makeStore()
    store.dispatch(setDeviceType(device))
    store.dispatch(receiveHomePosts([{ data: post, context: { vote: null, liked: false, can_delete: false } }]))
    let rejectNext!: (error: Error) => void
    const next = new Promise<ReturnType<typeof page>>((_resolve, reject) => { rejectNext = reject })
    api.getComments.mockResolvedValueOnce(page([11], true)).mockReturnValueOnce(next).mockResolvedValueOnce(page([12], false))
    const { unmount } = render(<Provider store={store}><PostDiscussion postId={post.id} onClose={jest.fn()} /></Provider>)
    await screen.findByText("Комментарий 11")
    // Действие.
    act(intersectLatest)
    // Проверка.
    expect(screen.queryByText("Комментарий 11")).not.toBeNull()
    expect(screen.getAllByRole("progressbar")).toHaveLength(1)
    await act(async () => { rejectNext(new Error("offline")) })
    expect(screen.queryByText("Комментарий 11")).not.toBeNull()
    expect(screen.getAllByRole("button", { name: "Обновить" })).toHaveLength(1)
    fireEvent.click(screen.getByRole("button", { name: "Обновить" }))
    await screen.findByText("Комментарий 12")
    expect(screen.queryByText("Комментарий 11")).not.toBeNull()
    expect(api.getComments).toHaveBeenNthCalledWith(3, "post", post.id, { id: 11 }, 10)
    unmount()
    expect(observers.every(observer => observer.disconnected)).toBe(true)
})

test("после ошибки первой страницы повтор показывает пустое обсуждение", async () => {
    // Подготовка.
    const store = makeStore()
    store.dispatch(setDeviceType("desktop"))
    store.dispatch(receiveHomePosts([{ data: post, context: { vote: null, liked: false, can_delete: false } }]))
    api.getComments.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(page([], false))
    render(<Provider store={store}><PostDiscussion postId={post.id} onClose={jest.fn()} /></Provider>)
    // Действие.
    fireEvent.click(await screen.findByRole("button", { name: "Обновить" }))
    // Проверка.
    await screen.findByText("Комментариев нет")
    expect(screen.queryByRole("progressbar")).toBeNull()
    expect(screen.queryByRole("button", { name: "Обновить" })).toBeNull()
})

test("наблюдатель запрашивает страницу один раз и отключается при размонтировании", () => {
    // Подготовка.
    const onNext = jest.fn()
    const { unmount } = render(<div style={{ overflowY: "auto", height: 200 }}><CommentsList commentsLength={1} hasMore onNext={onNext}>Первый</CommentsList></div>)
    const observer = observers[0]
    // Действие.
    act(() => { observer.intersect(false); observer.intersect(); observer.intersect() })
    // Проверка.
    expect(onNext).toHaveBeenCalledTimes(1)
    unmount()
    expect(observer.disconnect).toHaveBeenCalledTimes(1)
})

test("после добавления страницы наблюдатель разрешает следующую догрузку", () => {
    // Подготовка.
    const firstCallback = jest.fn()
    const nextCallback = jest.fn()
    const { rerender } = render(<CommentsList commentsLength={1} hasMore onNext={firstCallback}>Первый</CommentsList>)
    act(intersectLatest)
    // Действие.
    rerender(<CommentsList commentsLength={2} hasMore onNext={nextCallback}>Первый и второй</CommentsList>)
    act(intersectLatest)
    // Проверка.
    expect(firstCallback).toHaveBeenCalledTimes(1)
    expect(nextCallback).toHaveBeenCalledTimes(1)
    expect(observers[0].disconnect).toHaveBeenCalledTimes(1)
})

test("при остановленной пагинации не создаёт наблюдатель и не запрашивает страницу", () => {
    // Подготовка.
    const onNext = jest.fn()
    // Действие.
    render(<CommentsList commentsLength={1} hasMore={false} onNext={onNext}>Первый</CommentsList>)
    // Проверка.
    expect(observers).toHaveLength(0)
    expect(onNext).not.toHaveBeenCalled()
})

test("кнопки оценки заблокированы во время запроса, комментарии доступны", () => {
    // Подготовка.
    const onVoteUp = jest.fn()
    const onVoteDown = jest.fn()
    const onOpenComments = jest.fn()
    render(<PostActions userVote={null} likesCount={0} voting onVoteUp={onVoteUp} onVoteDown={onVoteDown} onOpenComments={onOpenComments} />)
    // Действие.
    fireEvent.click(screen.getByRole("button", { name: "Поставить лайк" }))
    fireEvent.click(screen.getByRole("button", { name: "Поставить дизлайк" }))
    fireEvent.click(screen.getByRole("button", { name: "Комментарии к посту" }))
    // Проверка.
    expect(onVoteUp).not.toHaveBeenCalled()
    expect(onVoteDown).not.toHaveBeenCalled()
    expect(onOpenComments).toHaveBeenCalledTimes(1)
})

test("не показывает кнопку комментариев без обработчика открытия", () => {
    // Подготовка.
    const onVoteUp = jest.fn()
    // Действие.
    render(<PostActions userVote={null} likesCount={0} onVoteUp={onVoteUp} onVoteDown={jest.fn()} />)
    fireEvent.click(screen.getByRole("button", { name: "Поставить лайк" }))
    // Проверка.
    expect(screen.queryByRole("button", { name: "Комментарии к посту" })).toBeNull()
    expect(onVoteUp).toHaveBeenCalledTimes(1)
})


test("после закрытия списка игнорирует уже поставленное в очередь событие наблюдателя", () => {
    // Подготовка.
    const onNext = jest.fn()
    const { unmount } = render(<CommentsList commentsLength={1} hasMore onNext={onNext}>Первый</CommentsList>)
    const observer = observers[0]
    // Действие.
    unmount()
    act(() => observer.intersect())
    // Проверка.
    expect(onNext).not.toHaveBeenCalled()
})
