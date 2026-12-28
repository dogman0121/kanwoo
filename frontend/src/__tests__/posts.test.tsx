import React from "react"
import "@testing-library/jest-dom"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { combineReducers, configureStore, createAction, type UnknownAction } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import postsReducer from "@/features/post/states/reducer"
import { fetchPosts, publishPost, setPostVote, deletePost } from "@/features/post/states/thunks"
import { addBlock, fetchComments, sendComment } from "@/features/post/states/comments/slice"
import { selectCommentsBlockById } from "@/features/post/states/comments/selectors"
import { postsClientApi } from "@/features/post/api/client.api"
import { commentsClientApi } from "@/features/comment/api/client.api"
import { commentsReducer } from "@/features/comment/states/reducer"
import PostsInput from "@/features/post/components/PostsInput"
import PostsCard from "@/features/post/components/PostsCard"
import PostAction from "@/features/post/components/PostAction"
import Posts from "@/features/profile/components/Posts"
import PostDiscussion from "@/features/post/components/PostDiscussion"
import UI from "@/app/_components/UI"
import pageReducer, { initProfile } from "@/lib/state/features/profile-page/page/slice"
import CommentInput from "@/features/comment/components/ui/CommentInput"
import { addComment, voteComment } from "@/features/comment/states/comments/slice"
import { setDeviceType } from "@/features/global/states/app/slice"
import { closeInput, openInput } from "@/features/comment/states/comments/slice"
import appReducer from "@/features/global/states/app/slice"
import { createTheme, ThemeProvider } from "@mui/material/styles"
import { Dialog, DialogContent, DialogTitle } from "@mui/material"
import mainTheme from "@/constants/themes/main.theme"

jest.mock("@/features/post/api/client.api")
jest.mock("@/features/comment/api/client.api")
jest.mock("uuid", () => ({ v4: () => "test-id" }))
jest.mock("@/components/ReportDialog", () => ({ __esModule: true, default: () => null }))
jest.mock("@/components/Share", () => ({ __esModule: true, default: () => null }))
jest.mock("@/features/auth/components/AuthModal", () => ({ __esModule: true, default: () => null }))
jest.mock("@/features/collection/components/CreateDialog", () => ({ __esModule: true, default: () => null }))
jest.mock("@/features/collection/components/MangaAddRemoveDialog", () => ({ __esModule: true, default: () => null }))
jest.mock("@/features/search/components/SearchModal", () => ({ __esModule: true, default: () => null }))

const profile = { id: 7, slug: "author", name: "Author", avatar: "", about: "", links: [], created_at: "2026-01-01", subscribers_count: 0 }
const changeActor = createAction<typeof profile | null>("test/changeActor")
const post = (id: number) => ({ id, text: `Post ${id}`, creator: profile, created_at: "2026-01-01T10:00:00Z", likes_count: 0, dislikes_count: 0, comments_count: 0 })
const response = (ids: number[], more = false) => ({
    data: ids.map(post), context: ids.map(() => ({ liked: false, vote: null, can_delete: true })),
    pagination: { cursor: ids.length ? { id: ids[ids.length - 1] } : null, has_more: more, limit: 10 },
    metadata: { total_count: ids.length }, permission: null,
})
const store = (signedIn = true) => configureStore({ reducer: {
    posts: postsReducer, comments: commentsReducer,
    profilePage: combineReducers({ page: pageReducer }),
    global: combineReducers({ app: appReducer }),
    auth: (state = { authProfile: { profile: { profile: signedIn ? profile : null } } }, action: UnknownAction) =>
        changeActor.match(action) ? { authProfile: { profile: { profile: action.payload } } } : state,
} })
const postsApi = postsClientApi as jest.Mocked<typeof postsClientApi>
const commentsApi = commentsClientApi as jest.Mocked<typeof commentsClientApi>
const originalIntersectionObserver = Object.getOwnPropertyDescriptor(globalThis, "IntersectionObserver")
let postsObserver: { callback: IntersectionObserverCallback, observer: IntersectionObserver } | null = null

beforeEach(() => {
    jest.clearAllMocks()
    postsObserver = null
    Object.defineProperty(globalThis, "IntersectionObserver", {
        configurable: true,
        value: jest.fn().mockImplementation((callback: IntersectionObserverCallback, options: IntersectionObserverInit) => {
            const entry = {
                callback,
                observer: {
                    observe: jest.fn(),
                    disconnect: jest.fn(() => { if (postsObserver === entry) postsObserver = null }),
                } as unknown as IntersectionObserver,
            }
            if (!options.root) postsObserver = entry
            return entry.observer
        }),
    })
})

afterEach(() => {
    if (originalIntersectionObserver) Object.defineProperty(globalThis, "IntersectionObserver", originalIntersectionObserver)
    else Reflect.deleteProperty(globalThis, "IntersectionObserver")
})

async function loadNextPostsPage() {
    await waitFor(() => expect(postsObserver).not.toBeNull())
    const { callback, observer } = postsObserver!
    act(() => { callback([{ isIntersecting: true } as IntersectionObserverEntry], observer) })
    return { callback, observer }
}

test("LoadingBox shows its loader until loading finishes and preserves existing cards during pagination", async () => {
    let finish!: (value: ReturnType<typeof response>) => void
    postsApi.getProfilePosts.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }) as never)
    const state = store(false)
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    render(<Provider store={state}><Posts /></Provider>)

    expect(screen.getByRole("progressbar")).toBeInTheDocument()
    expect(screen.queryByText("Постов пока нет")).not.toBeInTheDocument()
    await act(async () => { finish(response([3], true)) })
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument()

    postsApi.getProfilePosts.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }) as never)
    const observer = await loadNextPostsPage()
    act(() => { observer.callback([{ isIntersecting: true } as IntersectionObserverEntry], observer.observer) })
    expect(postsApi.getProfilePosts).toHaveBeenCalledTimes(2)
    expect(screen.getByRole("progressbar")).toBeInTheDocument()
    expect(screen.getByRole("article")).toHaveTextContent("Post 3")
    expect(screen.queryByRole("button", { name: "Загрузить ещё" })).not.toBeInTheDocument()
    await act(async () => { finish(response([2])) })
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument()
    expect(screen.getAllByRole("article")).toHaveLength(2)
})

test("LoadingBox retries with its own button and restores the error state after a failed retry", async () => {
    postsApi.getProfilePosts.mockRejectedValueOnce(new Error("Offline"))
    const state = store(false)
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    render(<Provider store={state}><Posts /></Provider>)
    const retry = await screen.findByRole("button", { name: "Обновить" })
    expect(screen.queryByRole("button", { name: "Повторить" })).not.toBeInTheDocument()
    await waitFor(() => expect(retry).toBeEnabled())
    let fail!: (reason: Error) => void
    postsApi.getProfilePosts.mockImplementationOnce(() => new Promise((_resolve, reject) => { fail = reject }) as never)
    fireEvent.click(retry)
    expect(screen.getByRole("progressbar")).toBeInTheDocument()
    await act(async () => { fail(new Error("Still offline")) })
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Обновить" })).toBeEnabled()
})

test("pagination deduplicates posts, refresh drops deleted records, and likes change only after success", async () => {
    const state = store()
    postsApi.getProfilePosts.mockResolvedValueOnce(response([3, 2], true) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author" }))
    postsApi.getProfilePosts.mockResolvedValueOnce(response([2, 1]) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author", more: true }))
    expect(postsApi.getProfilePosts).toHaveBeenLastCalledWith("author", { id: 2 })
    expect(state.getState().posts.feed.feeds["author:7"].ids).toEqual([3, 2, 1])
    postsApi.setVote.mockRejectedValueOnce(new Error("Offline"))
    await state.dispatch(setPostVote({ id: 3, vote: 1 }))
    expect(state.getState().posts.feed.entities[3].data.likes_count).toBe(0)
    expect(state.getState().posts.feed.busy[3]).toBe(false)
    expect(state.getState().global.app.ui.snackbar).toEqual({
        open: true, context: { type: "error", message: "Не удалось изменить оценку. Попробуйте ещё раз." },
    })
    postsApi.setVote.mockResolvedValueOnce({ data: { ...post(3), likes_count: 1 }, context: { liked: true, vote: 1, can_delete: true } } as never)
    await state.dispatch(setPostVote({ id: 3, vote: 1 }))
    expect(state.getState().posts.feed.entities[3].context.liked).toBe(true)
    postsApi.getProfilePosts.mockResolvedValueOnce(response([3]) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author" }))
    expect(state.getState().posts.feed.feeds["author:7"].ids).toEqual([3])
})

test("publication and deletion update feeds after confirmed API success", async () => {
    const state = store()
    postsApi.create.mockResolvedValueOnce({ data: post(5), context: { liked: false, vote: null, can_delete: true } } as never)
    await state.dispatch(publishPost({ key: "author:7", text: "Post 5" }))
    expect(state.getState().posts.feed.feeds["author:7"].ids).toEqual([5])
    postsApi.remove.mockRejectedValueOnce(new Error("No"))
    await state.dispatch(deletePost(5))
    expect(state.getState().posts.feed.feeds["author:7"].ids).toEqual([5])
    expect(state.getState().global.app.ui.snackbar).toEqual({
        open: true, context: { type: "error", message: "Не удалось удалить пост. Попробуйте ещё раз." },
    })
    postsApi.remove.mockResolvedValueOnce({} as never)
    await state.dispatch(deletePost(5))
    expect(state.getState().posts.feed.feeds["author:7"].ids).toEqual([])
})

test("post comments populate the shared comment and thread stores", async () => {
    const state = store()
    postsApi.create.mockResolvedValueOnce({ data: post(5), context: { liked: false, vote: null, can_delete: true } } as never)
    await state.dispatch(publishPost({ key: "author:7", text: "Post 5" }))
    const comment = { id: 11, text: "Comment", creator: profile, created_at: "2026-01-01", up_votes: 0, down_votes: 0, replies_count: 0 }
    commentsApi.getComments.mockResolvedValueOnce({ data: [comment], context: [{ viewer: { vote: null } }], pagination: { cursor: { id: 11 }, has_more: false, limit: 10 } } as never)
    state.dispatch(addBlock({ entityId: 5, contextKey: "5:7" }))
    await state.dispatch(fetchComments(selectCommentsBlockById(state.getState(), "5:7")!))
    expect(commentsApi.getComments).toHaveBeenCalledWith("post", 5, undefined, 10)
    expect(state.getState().comments.comments.entities[11].comment.data.text).toBe("Comment")
    expect(state.getState().comments.threads.entities[11].rootCommentId).toBe(11)
    commentsApi.addComment.mockResolvedValueOnce({ data: { ...comment, id: 12 }, context: { viewer: { vote: null } } } as never)
    await state.dispatch(sendComment({ commentsBlock: selectCommentsBlockById(state.getState(), "5:7")!, text: "Comment" }))
    expect(state.getState().posts.comments.entities["5:7"].commentsIds).toEqual([12, 11])
    expect(state.getState().posts.feed.entities[5].data.comments_count).toBe(1)
})

test("card deletion requires confirmation and can be cancelled", async () => {
    const state = store()
    postsApi.getProfilePosts.mockResolvedValueOnce(response([5]) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author" }))
    render(<Provider store={state}><PostsCard id={5} /></Provider>)
    expect(screen.queryByRole("menu")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Действия с постом" }))
    const menu = await screen.findByRole("menu")
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    expect(postsApi.remove).not.toHaveBeenCalled()
    fireEvent.click(within(menu).getByRole("menuitem", { name: "Удалить" }))
    const dialog = await screen.findByRole("dialog")
    expect(dialog).toHaveTextContent("Пост и его обсуждение исчезнут из профиля.")
    expect(postsApi.remove).not.toHaveBeenCalled()
    fireEvent.click(within(dialog).getByRole("button", { name: "Нет" }))
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    fireEvent.keyDown(screen.getByRole("menu"), { key: "Escape" })
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument())
    expect(postsApi.remove).not.toHaveBeenCalled()
    expect(screen.getByRole("article")).toHaveTextContent("Post 5")

    postsApi.remove.mockResolvedValueOnce({} as never)
    fireEvent.click(screen.getByRole("button", { name: "Действия с постом" }))
    fireEvent.click(await screen.findByRole("menuitem", { name: "Удалить" }))
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Да" }))
    await waitFor(() => expect(screen.queryByRole("article", { hidden: true })).not.toBeInTheDocument())
    expect(postsApi.remove).toHaveBeenCalledTimes(1)
    expect(postsApi.remove).toHaveBeenCalledWith(5)
    expect(state.getState().posts.feed.feeds["author:7"].ids).toEqual([])
})

test("failed card deletion uses the global snackbar and preserves the card", async () => {
    const state = store()
    postsApi.getProfilePosts.mockResolvedValueOnce(response([5]) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author" }))
    postsApi.remove.mockRejectedValueOnce(new Error("Offline"))
    render(<Provider store={state}><PostsCard id={5} /></Provider>)
    fireEvent.click(screen.getByRole("button", { name: "Действия с постом" }))
    fireEvent.click(await screen.findByRole("menuitem", { name: "Удалить" }))
    fireEvent.click(within(await screen.findByRole("dialog")).getByRole("button", { name: "Да" }))
    await waitFor(() => expect(state.getState().global.app.ui.snackbar.open).toBe(true))
    expect(state.getState().global.app.ui.snackbar.context).toEqual({ type: "error", message: "Не удалось удалить пост. Попробуйте ещё раз." })
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await waitFor(() => expect(screen.queryByRole("menu")).not.toBeInTheDocument())
    expect(screen.getByRole("article")).toHaveTextContent("Post 5")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Действия с постом" })).toBeEnabled()
})

test("card hides the actions menu when deletion is not permitted", async () => {
    const state = store()
    postsApi.getProfilePosts.mockResolvedValueOnce({ ...response([5]), context: [{ liked: false, vote: null, can_delete: false }] } as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author" }))
    render(<Provider store={state}><PostsCard id={5} /></Provider>)
    expect(screen.getByRole("article")).toHaveTextContent("Post 5")
    expect(screen.queryByRole("button", { name: "Действия с постом" })).not.toBeInTheDocument()
    expect(screen.queryByRole("menuitem", { name: "Удалить" })).not.toBeInTheDocument()
})

test("card like errors use the global snackbar and allow retrying", async () => {
    const state = store()
    postsApi.getProfilePosts.mockResolvedValueOnce(response([5]) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author" }))
    postsApi.setVote.mockRejectedValueOnce(new Error("Offline"))
    render(<Provider store={state}><PostsCard id={5} /></Provider>)
    fireEvent.click(screen.getByRole("button", { name: "Поставить лайк" }))
    await waitFor(() => expect(state.getState().global.app.ui.snackbar.open).toBe(true))
    expect(state.getState().global.app.ui.snackbar.context).toEqual({ type: "error", message: "Не удалось изменить оценку. Попробуйте ещё раз." })
    expect(screen.getByRole("button", { name: "Поставить лайк" })).toHaveAttribute("aria-pressed", "false")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()

    postsApi.setVote.mockResolvedValueOnce({ data: { ...post(5), likes_count: 1 }, context: { liked: true, vote: 1, can_delete: true } } as never)
    fireEvent.click(screen.getByRole("button", { name: "Поставить лайк" }))
    expect(await screen.findByRole("button", { name: "Убрать лайк" })).toHaveAttribute("aria-pressed", "true")
    expect(within(screen.getByRole("group", { name: "Лайки поста" })).getByText("1")).toBeInTheDocument()

    postsApi.setVote.mockResolvedValueOnce({ data: post(5), context: { liked: false, vote: null, can_delete: true } } as never)
    fireEvent.click(screen.getByRole("button", { name: "Убрать лайк" }))
    expect(await screen.findByRole("button", { name: "Поставить лайк" })).toHaveAttribute("aria-pressed", "false")
    expect(within(screen.getByRole("group", { name: "Лайки поста" })).getByText("0")).toBeInTheDocument()
})

test.each(["mobile", "desktop"] as const)("%s opens one shared discussion and switches posts without mixing comments", async device => {
    const state = store(false)
    state.dispatch(setDeviceType(device))
    postsApi.getProfilePosts.mockResolvedValueOnce(response([5, 4]) as never)
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    const comment = (id: number, text: string) => ({ id, text, creator: profile, created_at: "2026-01-01", up_votes: 0, down_votes: 0, replies_count: 0 })
    const commentResponse = (id: number, text: string) => ({ data: [comment(id, text)], context: [{ viewer: { vote: null } }], pagination: { cursor: null, has_more: false, limit: 10 } })
    commentsApi.getComments.mockResolvedValueOnce(commentResponse(11, "First discussion") as never)
        .mockResolvedValueOnce(commentResponse(12, "Second discussion") as never)
    render(<Provider store={state}><Posts /></Provider>)
    const first = (await screen.findAllByRole("button", { name: "Комментарии к посту" }))[0]
    expect(first).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByRole("heading", { name: "Комментарии" })).not.toBeInTheDocument()
    fireEvent.click(first)
    expect(await screen.findByText("First discussion")).toBeInTheDocument()
    expect(screen.getAllByRole("heading", { name: "Комментарии" })).toHaveLength(1)
    if (device === "desktop") {
        expect(screen.getByRole("dialog", { name: "Author" })).toHaveTextContent("Post 5")
        expect(screen.queryByText("Введите комментарий")).not.toBeInTheDocument()
    } else {
        expect(screen.queryByRole("dialog", { name: "Author" })).not.toBeInTheDocument()
        expect(screen.getByText("Введите комментарий").closest(".MuiDrawer-paper")).toBeInTheDocument()
        fireEvent.click(screen.getByText("Введите комментарий"))
        fireEvent.change(screen.getByRole("textbox"), { target: { value: "Old draft" } })
        act(() => { state.dispatch(openInput({ parentCommentId: 11, commentId: 11 })) })
    }
    fireEvent.click(screen.getByRole("button", { name: "Закрыть комментарии" }))
    await waitFor(() => expect(screen.queryByRole("heading", { name: "Комментарии" })).not.toBeInTheDocument())
    expect(first).toHaveAttribute("aria-expanded", "false")
    fireEvent.click(screen.getAllByRole("button", { name: "Комментарии к посту" })[1])
    expect(await screen.findByText("Second discussion")).toBeInTheDocument()
    expect(screen.queryByText("First discussion")).not.toBeInTheDocument()
    expect(screen.queryByText("Ответ для Author")).not.toBeInTheDocument()
    expect(screen.queryByDisplayValue("Old draft")).not.toBeInTheDocument()
    expect(commentsApi.getComments).toHaveBeenLastCalledWith("post", 4, undefined, 10)
    expect(screen.getAllByRole("heading", { name: "Комментарии" })).toHaveLength(1)
})

test.each(["mobile", "desktop"] as const)("%s closes the old discussion when the viewed profile changes", async device => {
    const state = store(false)
    state.dispatch(setDeviceType(device))
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    postsApi.getProfilePosts.mockResolvedValueOnce(response([5]) as never).mockResolvedValueOnce(response([4]) as never)
    commentsApi.getComments.mockResolvedValueOnce({ data: [], context: [], pagination: { cursor: null, has_more: false, limit: 10 } } as never)
    render(<Provider store={state}><Posts /></Provider>)
    fireEvent.click(await screen.findByRole("button", { name: "Комментарии к посту" }))
    expect(await screen.findByRole("heading", { name: "Комментарии" })).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument())
    act(() => {
        state.dispatch(initProfile({ profile: { ...profile, id: 8, slug: "other" }, profileContext: { viewer: { is_subscribed: false } } }))
    })
    expect(await screen.findByText("Post 4")).toBeInTheDocument()
    expect(screen.queryByText("Post 5")).not.toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Комментарии" })).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Комментарии к посту" })).toHaveAttribute("aria-expanded", "false")
    expect(postsApi.getProfilePosts).toHaveBeenLastCalledWith("other", null)
})

test("mobile comments show loading, retry failures, preserve failed drafts, and publish to the selected post", async () => {
    const state = store()
    state.dispatch(setDeviceType("mobile"))
    postsApi.getProfilePosts.mockResolvedValueOnce(response([5]) as never)
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    let fail!: (reason: Error) => void
    commentsApi.getComments.mockImplementationOnce(() => new Promise((_resolve, reject) => { fail = reject }) as never)
        .mockResolvedValueOnce({ data: [], context: [], pagination: { cursor: null, has_more: false, limit: 10 } } as never)
    render(<Provider store={state}><Posts /></Provider>)
    fireEvent.click(await screen.findByRole("button", { name: "Комментарии к посту" }))
    expect(screen.getByRole("progressbar")).toBeInTheDocument()
    expect(screen.queryByText("Комментариев нет")).not.toBeInTheDocument()
    expect(screen.queryByText("Нет комментариев")).not.toBeInTheDocument()
    await act(async () => { fail(new Error("Offline")) })
    expect(await screen.findByText("Не удалось загрузить комментарии.")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Обновить" }))
    expect(await screen.findByText("Комментариев нет")).toBeInTheDocument()
    fireEvent.click(screen.getByText("Введите комментарий"))
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Draft" } })
    commentsApi.addComment.mockRejectedValueOnce(new Error("Offline"))
    fireEvent.click(screen.getByRole("button", { name: "Отправить комментарий" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Текст сохранён")
    expect(screen.getByRole("textbox")).toHaveValue("Draft")
    await waitFor(() => expect(screen.getByRole("button", { name: "Отправить комментарий" })).toBeEnabled())
    commentsApi.addComment.mockResolvedValueOnce({ data: { id: 11, text: "Draft", creator: profile, created_at: "2026-01-01", up_votes: 0, down_votes: 0, replies_count: 0 }, context: { viewer: { vote: null } } } as never)
    fireEvent.click(screen.getByRole("button", { name: "Отправить комментарий" }))
    expect(await screen.findByText("Draft")).toBeInTheDocument()
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveValue(""))
    expect(commentsApi.addComment).toHaveBeenLastCalledWith("post", 5, "Draft")
    expect(state.getState().posts.feed.entities[5].data.comments_count).toBe(1)

    act(() => { state.dispatch(closeInput()) })
    fireEvent.click(screen.getByRole("button", { name: "Ответить" }))
    expect(screen.getByRole("textbox")).toBeInTheDocument()
    expect(screen.getByText("Ответ для Author")).toBeInTheDocument()
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Reply draft" } })
    commentsApi.addReply.mockRejectedValueOnce(new Error("Offline"))
    fireEvent.click(screen.getByRole("button", { name: "Отправить комментарий" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Текст сохранён")
    expect(screen.getByRole("textbox")).toHaveValue("Reply draft")
    expect(screen.getByText("Ответ для Author")).toBeInTheDocument()
    expect(commentsApi.addReply).toHaveBeenCalledWith(11, "Reply draft")
    expect(state.getState().posts.feed.entities[5].data.comments_count).toBe(1)
    await waitFor(() => expect(screen.getByRole("button", { name: "Отправить комментарий" })).toBeEnabled())
    commentsApi.addReply.mockResolvedValueOnce({ data: { id: 12, text: "Reply draft", creator: profile, created_at: "2026-01-01", up_votes: 0, down_votes: 0, replies_count: 0 }, context: { viewer: { vote: null } } } as never)
    fireEvent.click(screen.getByRole("button", { name: "Отправить комментарий" }))
    expect(await screen.findByText("Reply draft")).toBeInTheDocument()
    expect(state.getState().posts.feed.entities[5].data.comments_count).toBe(2)
})

test.each(["mobile", "desktop"] as const)("%s discards late comment responses after the active profile changes", async device => {
    const state = store()
    state.dispatch(setDeviceType(device))
    postsApi.getProfilePosts.mockResolvedValueOnce(response([5]) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author" }))
    const comment = { id: 11, creator: profile, created_at: "2026-01-01", up_votes: 0, down_votes: 0, replies_count: 0 }
    const commentResponse = (text: string, vote: number | null) => ({ data: [{ ...comment, text }], context: [{ viewer: { vote } }], pagination: { cursor: null, has_more: false, limit: 10 } })
    let finish!: (value: ReturnType<typeof commentResponse>) => void
    commentsApi.getComments.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }) as never)
        .mockResolvedValueOnce(commentResponse("Guest context", null) as never)
    render(<Provider store={state}><PostDiscussion postId={5} onClose={jest.fn()} /></Provider>)
    expect(screen.getByRole("progressbar")).toBeInTheDocument()
    act(() => { state.dispatch(changeActor(null)) })
    expect(await screen.findByText("Guest context")).toBeInTheDocument()
    await act(async () => { finish(commentResponse("Old signed-in context", 1)) })
    expect(screen.queryByText("Old signed-in context")).not.toBeInTheDocument()
    expect(state.getState().comments.comments.entities[11].comment.context?.viewer.vote).toBeNull()
    expect(selectCommentsBlockById(state.getState(), "5:guest").commentsIds).toEqual([11])
})

test("reopening a shared comments block ignores its old request and prevents duplicate loads", async () => {
    const state = store()
    const comment = { id: 11, creator: profile, created_at: "2026-01-01", up_votes: 0, down_votes: 0, replies_count: 0 }
    const commentResponse = (text: string) => ({ data: [{ ...comment, text }], context: [{ viewer: { vote: null } }], pagination: { cursor: null, has_more: false, limit: 10 } })
    let finish!: (value: ReturnType<typeof commentResponse>) => void
    commentsApi.getComments.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }) as never)
        .mockResolvedValueOnce(commentResponse("Fresh") as never)
    state.dispatch(addBlock({ entityId: 5, contextKey: "5:7" }))
    const first = state.dispatch(fetchComments(selectCommentsBlockById(state.getState(), "5:7")))
    await state.dispatch(fetchComments(selectCommentsBlockById(state.getState(), "5:7")))
    expect(commentsApi.getComments).toHaveBeenCalledTimes(1)
    state.dispatch(addBlock({ entityId: 5, contextKey: "5:7" }))
    await state.dispatch(fetchComments(selectCommentsBlockById(state.getState(), "5:7")))
    finish(commentResponse("Stale"))
    await first
    expect(selectCommentsBlockById(state.getState(), "5:7").status).toBe("succeeded")
    expect(selectCommentsBlockById(state.getState(), "5:7").commentsIds).toEqual([11])
    expect(state.getState().comments.comments.entities[11].comment.data.text).toBe("Fresh")
})

test.each(["mobile", "desktop"] as const)("%s discussion paginates inside its scroll container and preserves comments after a failed page", async device => {
    const originalObserver = Object.getOwnPropertyDescriptor(globalThis, "IntersectionObserver")
    let intersect!: IntersectionObserverCallback
    let observerRoot: Element | Document | null | undefined
    Object.defineProperty(globalThis, "IntersectionObserver", {
        configurable: true,
        value: jest.fn().mockImplementation((callback: IntersectionObserverCallback, options: IntersectionObserverInit) => {
            intersect = callback
            observerRoot = options.root
            return { observe: jest.fn(), disconnect: jest.fn() }
        }),
    })
    try {
        const state = store(false)
        state.dispatch(setDeviceType(device))
        postsApi.getProfilePosts.mockResolvedValueOnce(response([5]) as never)
        state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
        const comment = (id: number) => ({ id, text: `Comment ${id}`, creator: profile, created_at: "2026-01-01", up_votes: 0, down_votes: 0, replies_count: 0 })
        commentsApi.getComments.mockResolvedValueOnce({ data: [comment(12)], context: [{ viewer: { vote: null } }], pagination: { cursor: { id: 12 }, has_more: true, limit: 10 } } as never)
            .mockRejectedValueOnce(new Error("Offline"))
            .mockResolvedValueOnce({ data: [comment(11)], context: [{ viewer: { vote: null } }], pagination: { cursor: null, has_more: false, limit: 10 } } as never)
        render(<Provider store={state}><Posts /></Provider>)
        fireEvent.click(await screen.findByRole("button", { name: "Комментарии к посту" }))
        const first = await screen.findByText("Comment 12")
        expect(observerRoot).toContainElement(first)
        expect(observerRoot).toHaveStyle({ overflowY: device === "mobile" ? "scroll" : "auto" })
        act(() => { intersect([{ isIntersecting: true } as IntersectionObserverEntry], {} as IntersectionObserver) })
        expect(await screen.findByText("Не удалось загрузить комментарии.")).toBeInTheDocument()
        expect(screen.getByText("Comment 12")).toBeInTheDocument()
        expect(screen.queryByRole("alert")).not.toBeInTheDocument()
        expect(commentsApi.getComments).toHaveBeenLastCalledWith("post", 5, { id: 12 }, 10)
        fireEvent.click(screen.getByRole("button", { name: "Обновить" }))
        expect(await screen.findByText("Comment 11")).toBeInTheDocument()
        expect(screen.getByText("Comment 12")).toBeInTheDocument()
        expect(commentsApi.getComments).toHaveBeenLastCalledWith("post", 5, { id: 12 }, 10)
    } finally {
        if (originalObserver) Object.defineProperty(globalThis, "IntersectionObserver", originalObserver)
        else Reflect.deleteProperty(globalThis, "IntersectionObserver")
    }
})

test("desktop discussion presents the post itself and keeps the composer outside the scrolling content", async () => {
    const state = store()
    state.dispatch(setDeviceType("desktop"))
    postsApi.getProfilePosts.mockResolvedValueOnce(response([5]) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author" }))
    commentsApi.getComments.mockResolvedValueOnce({ data: [], context: [], pagination: { cursor: null, has_more: false, limit: 10 } } as never)
    render(<Provider store={state}><PostDiscussion postId={5} onClose={jest.fn()} /></Provider>)
    const dialog = screen.getByRole("dialog", { name: "Author" })
    expect(await within(dialog).findByText("Нет комментариев")).toBeInTheDocument()
    expect(within(dialog).queryByRole("article")).not.toBeInTheDocument()
    expect(within(dialog).queryByRole("button", { name: "Комментарии к посту" })).not.toBeInTheDocument()
    const author = within(dialog).getByRole("link", { name: "Author" })
    expect(author.closest(".MuiDialogTitle-root")).toBeInTheDocument()
    expect(author).toHaveAttribute("href", "/profiles/author?")
    expect(dialog.querySelector("time")).toHaveAttribute("dateTime", post(5).created_at)
    const content = within(dialog).getByText("Post 5").parentElement!.parentElement!
    expect(content).toHaveStyle({ overflowY: "auto", minHeight: 0 })
    const input = within(dialog).getByRole("textbox")
    const footer = input.closest("footer")!
    expect(footer).toHaveStyle({ flexShrink: 0 })
    expect(content.contains(input)).toBe(false)
    expect(content.nextElementSibling).toBe(footer)
    expect(dialog.querySelectorAll(`[id="${author.id}"]`)).toHaveLength(1)

    postsApi.setVote.mockResolvedValueOnce({ data: { ...post(5), likes_count: 1 }, context: { liked: true, vote: 1, can_delete: true } } as never)
    fireEvent.click(within(dialog).getByRole("button", { name: "Поставить лайк" }))
    expect(await within(dialog).findByRole("button", { name: "Убрать лайк" })).toBeInTheDocument()

    commentsApi.addComment.mockRejectedValueOnce(new Error("Offline"))
        .mockResolvedValueOnce({ data: { id: 11, text: "New comment", creator: profile, created_at: "2026-01-01", replies_count: 0, up_votes: 0, down_votes: 0 }, context: { viewer: { vote: null } } } as never)
    fireEvent.change(input, { target: { value: "New comment" } })
    fireEvent.click(within(dialog).getByRole("button", { name: "Отправить" }))
    expect(await within(dialog).findByRole("alert")).toHaveTextContent("Текст сохранён")
    expect(input).toHaveValue("New comment")
    await waitFor(() => expect(within(dialog).getByRole("button", { name: "Отправить" })).toBeEnabled())
    fireEvent.click(within(dialog).getByRole("button", { name: "Отправить" }))
    expect(await within(dialog).findByText("New comment")).toBeInTheDocument()
    await waitFor(() => expect(input).toHaveValue(""))
    expect(commentsApi.addComment).toHaveBeenLastCalledWith("post", 5, "New comment")
})

test.each(["light", "dark"] as const)("%s theme preserves the chosen dialog width, base padding, and transparent composer surface", async mode => {
    const state = store()
    state.dispatch(setDeviceType("desktop"))
    postsApi.getProfilePosts.mockResolvedValueOnce(response([5]) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author" }))
    commentsApi.getComments.mockResolvedValueOnce({ data: [], context: [], pagination: { cursor: null, has_more: false, limit: 10 } } as never)
    const theme = createTheme({
        components: mainTheme.components,
        spacing: mainTheme.spacing,
        palette: { mode, background: { paper: mode === "dark" ? "#1c1c1c" : "#ffffff" } },
    })
    const reference = render(<ThemeProvider theme={theme}><Dialog open><DialogTitle>Reference title</DialogTitle><DialogContent>Reference content</DialogContent></Dialog></ThemeProvider>)
    const baseContentPadding = getComputedStyle(screen.getByText("Reference content")).padding
    const baseTitlePadding = getComputedStyle(screen.getByText("Reference title")).padding
    reference.unmount()
    render(<Provider store={state}><ThemeProvider theme={theme}><PostDiscussion postId={5} onClose={jest.fn()} /></ThemeProvider></Provider>)
    const dialog = screen.getByRole("dialog", { name: "Author" })
    expect(await within(dialog).findByText("Нет комментариев")).toBeInTheDocument()
    expect(dialog).toHaveStyle({ width: "640px", backgroundColor: theme.palette.background.paper })
    const content = dialog.querySelector(".MuiDialogContent-root")!
    expect(getComputedStyle(content).padding).toBe(baseContentPadding)
    expect(getComputedStyle(dialog.querySelector(".MuiDialogTitle-root")!).padding).toBe(baseTitlePadding)
    const scrollContainer = within(dialog).getByText("Post 5").parentElement!.parentElement!
    expect(getComputedStyle(scrollContainer).padding).toBe("")
    expect(getComputedStyle(within(dialog).getByText("Post 5").parentElement!).padding).toBe("")
    const input = within(dialog).getByRole("textbox")
    expect(input.closest("footer")).toHaveStyle({ backgroundColor: "rgba(0, 0, 0, 0)" })
    expect(getComputedStyle(input.closest("footer")!).padding).toBe("")
})

test.each(["mobile", "desktop"] as const)("%s guest can retry comment loading and the input requests authorization without sending", async device => {
    const state = store(false)
    state.dispatch(setDeviceType(device))
    postsApi.getProfilePosts.mockResolvedValueOnce(response([5]) as never)
    await state.dispatch(fetchPosts({ key: "author:guest", slug: "author" }))
    commentsApi.getComments.mockRejectedValueOnce(new Error("Offline"))
        .mockResolvedValueOnce({ data: [], context: [], pagination: { cursor: null, has_more: false, limit: 10 } } as never)
    render(<Provider store={state}><PostDiscussion postId={5} onClose={jest.fn()} /></Provider>)
    expect(await screen.findByText("Не удалось загрузить комментарии.")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Обновить" }))
    expect(await screen.findByText(device === "mobile" ? "Комментариев нет" : "Нет комментариев")).toBeInTheDocument()
    if (device === "mobile") fireEvent.click(screen.getByText("Введите комментарий"))
    const input = screen.getByRole("textbox")
    fireEvent.change(input, { target: { value: "Guest draft" } })
    fireEvent.click(screen.getByRole("button", { name: device === "mobile" ? "Отправить комментарий" : "Отправить" }))
    expect(state.getState().global.app.ui.authSnackbarOpen).toBe(true)
    expect(commentsApi.addComment).not.toHaveBeenCalled()
    expect(input).toHaveValue("Guest draft")
})

test("pending post actions prevent another like while allowing comments", () => {
    const onVoteUp = jest.fn()
    const onVoteDown = jest.fn()
    const onClickCommentsButton = jest.fn()
    render(<PostAction userVote={null} likesCount={3} commentsCount={2} commentsOpen={false} pending onVoteUp={onVoteUp} onVoteDown={onVoteDown} onClickCommentsButton={onClickCommentsButton} />)
    const like = screen.getByRole("button", { name: "Поставить лайк" })
    expect(like).toBeDisabled()
    fireEvent.click(like)
    expect(onVoteUp).not.toHaveBeenCalled()
    const dislike = screen.getByRole("button", { name: "Поставить дизлайк" })
    expect(dislike).toBeDisabled()
    fireEvent.click(dislike)
    expect(onVoteDown).not.toHaveBeenCalled()
    expect(within(screen.getByRole("group", { name: "Лайки поста" })).getByText("3")).toBeInTheDocument()
    expect(within(screen.getByRole("group", { name: "Комментарии поста" })).getByText("2")).toBeInTheDocument()
    fireEvent.click(screen.getByRole("button", { name: "Комментарии к посту" }))
    expect(onClickCommentsButton).toHaveBeenCalledTimes(1)
})

test.each([1, -1] as const)("vote thunk notifies guests without calling the API: %s", async vote => {
    const state = store(false)
    const result = await state.dispatch(setPostVote({ id: 5, vote }))
    expect(result.meta.requestStatus).toBe("rejected")
    expect(state.getState().global.app.ui.authSnackbarOpen).toBe(true)
    expect(state.getState().global.app.ui.snackbar.open).toBe(false)
    expect(postsApi.setVote).not.toHaveBeenCalled()
    expect(state.getState().posts.feed.entities[5]).toBeUndefined()
    expect(state.getState().posts.feed.busy[5]).toBe(false)
})

test("card votes switch between like and dislike and can be removed", async () => {
    const state = store()
    postsApi.getProfilePosts.mockResolvedValueOnce(response([5]) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author" }))
    render(<Provider store={state}><PostsCard id={5} /></Provider>)
    const voteResponse = (vote: -1 | 1 | null) => ({
        data: { ...post(5), likes_count: vote === 1 ? 1 : 0, dislikes_count: vote === -1 ? 1 : 0 },
        context: { liked: vote === 1, vote, can_delete: true },
    })
    postsApi.setVote.mockResolvedValueOnce(voteResponse(-1) as never)
    fireEvent.click(screen.getByRole("button", { name: "Поставить дизлайк" }))
    expect(await screen.findByRole("button", { name: "Убрать дизлайк" })).toHaveAttribute("aria-pressed", "true")
    expect(postsApi.setVote).toHaveBeenLastCalledWith(5, -1)

    postsApi.setVote.mockRejectedValueOnce(new Error("Offline"))
    fireEvent.click(screen.getByRole("button", { name: "Поставить лайк" }))
    await waitFor(() => expect(state.getState().global.app.ui.snackbar.open).toBe(true))
    expect(screen.getByRole("button", { name: "Убрать дизлайк" })).toHaveAttribute("aria-pressed", "true")

    postsApi.setVote.mockResolvedValueOnce(voteResponse(1) as never)
    fireEvent.click(screen.getByRole("button", { name: "Поставить лайк" }))
    expect(await screen.findByRole("button", { name: "Убрать лайк" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "Поставить дизлайк" })).toHaveAttribute("aria-pressed", "false")
    expect(postsApi.setVote).toHaveBeenLastCalledWith(5, 1)

    postsApi.setVote.mockResolvedValueOnce(voteResponse(-1) as never)
    fireEvent.click(screen.getByRole("button", { name: "Поставить дизлайк" }))
    expect(await screen.findByRole("button", { name: "Убрать дизлайк" })).toHaveAttribute("aria-pressed", "true")
    expect(screen.getByRole("button", { name: "Поставить лайк" })).toHaveAttribute("aria-pressed", "false")
    postsApi.setVote.mockResolvedValueOnce(voteResponse(null) as never)
    fireEvent.click(screen.getByRole("button", { name: "Убрать дизлайк" }))
    expect(await screen.findByRole("button", { name: "Поставить дизлайк" })).toHaveAttribute("aria-pressed", "false")
    expect(postsApi.setVote).toHaveBeenLastCalledWith(5, -1)
    expect(state.getState().posts.feed.entities[5].data.dislikes_count).toBe(0)
})

test("composer rejects blank input and keeps the draft after failure", async () => {
    const send = jest.fn().mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(undefined)
    render(<Provider store={store()}><PostsInput onSend={send} /></Provider>)
    expect(screen.getByPlaceholderText("О чём хотите рассказать?")).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Опубликовать" })).toBeDisabled()
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "  Draft  " } })
    fireEvent.click(screen.getByRole("button", { name: "Опубликовать" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Текст сохранён")
    expect(screen.getByRole("textbox")).toHaveValue("  Draft  ")
    await waitFor(() => expect(screen.getByRole("button", { name: "Опубликовать" })).toBeEnabled())
    fireEvent.click(screen.getByRole("button", { name: "Опубликовать" }))
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveValue(""))
    expect(send).toHaveBeenLastCalledWith("Draft")
})

test("post input respects an ongoing publication and its own text limit", () => {
    const send = jest.fn()
    const { rerender } = render(<Provider store={store()}><PostsInput onSend={send} pending /></Provider>)
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Draft" } })
    expect(screen.getByRole("button", { name: "Опубликовать" })).toBeDisabled()
    rerender(<Provider store={store()}><PostsInput onSend={send} /></Provider>)
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x".repeat(5001) } })
    expect(screen.getByRole("button", { name: "Опубликовать" })).toBeDisabled()
    expect(send).not.toHaveBeenCalled()
})

test.each([
    { kind: "post", limit: 5000, label: "Опубликовать" },
    { kind: "comment", limit: 1000, label: "Отправить" },
])("$kind input enforces its independent $limit character limit", async ({ kind, limit, label }) => {
    const send = jest.fn().mockResolvedValue(undefined)
    render(<Provider store={store()}>{kind === "post"
        ? <PostsInput onSend={send} />
        : <CommentInput size="medium" defaultOpen onSend={send} />
    }</Provider>)
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x".repeat(limit + 1) } })
    expect(screen.getByText(`${limit + 1} / ${limit}`)).toBeInTheDocument()
    const button = screen.getByRole("button", { name: label })
    expect(button).toBeDisabled()
    fireEvent.click(button)
    expect(send).not.toHaveBeenCalled()
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "x".repeat(limit) } })
    expect(screen.getByText(`${limit} / ${limit}`)).toBeInTheDocument()
    expect(button).toBeEnabled()
    fireEvent.click(button)
    await waitFor(() => expect(send).toHaveBeenCalledWith("x".repeat(limit)))
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveValue(""))
})

test("visitor sees an empty state without the publication form", async () => {
    postsApi.getProfilePosts.mockResolvedValueOnce(response([]) as never)
    const state = store(false)
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    render(<Provider store={state}><Posts /></Provider>)
    expect(await screen.findByText("Постов пока нет")).toBeInTheDocument()
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument()
})

test("feed errors appear through the global UI snackbar and can be retried without an inline alert", async () => {
    postsApi.getProfilePosts.mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(response([]) as never)
    const state = store()
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    render(<Provider store={state}><Posts /><UI /></Provider>)
    const message = await screen.findByText("Не удалось загрузить посты. Попробуйте ещё раз.")
    expect(message.closest(".MuiSnackbar-root")).toBeInTheDocument()
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(state.getState().global.app.ui.snackbar).toEqual({
        open: true,
        context: { type: "error", message: "Не удалось загрузить посты. Попробуйте ещё раз." },
    })
    fireEvent.click(await screen.findByRole("button", { name: "Обновить" }))
    expect(await screen.findByText("Постов пока нет")).toBeInTheDocument()
})

test("pagination errors use the global snackbar, preserve existing posts, and retry the same cursor", async () => {
    postsApi.getProfilePosts.mockResolvedValueOnce(response([3], true) as never)
        .mockRejectedValueOnce(new Error("Offline"))
        .mockResolvedValueOnce(response([2]) as never)
    const state = store(false)
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    render(<Provider store={state}><Posts /><UI /></Provider>)
    await screen.findByText("Post 3")
    await loadNextPostsPage()
    const retry = await screen.findByRole("button", { name: "Обновить" })
    expect(screen.getByRole("article")).toHaveTextContent("Post 3")
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
    expect(screen.getByText("Не удалось загрузить посты. Попробуйте ещё раз.").closest(".MuiSnackbar-root")).toBeInTheDocument()
    await waitFor(() => expect(retry).toBeEnabled())
    fireEvent.click(retry)
    expect(await screen.findByText("Post 2")).toBeInTheDocument()
    expect(screen.getAllByRole("article")).toHaveLength(2)
    expect(postsApi.getProfilePosts).toHaveBeenLastCalledWith("author", { id: 3 })
})

test("profile owner can publish a post through Posts and see its card", async () => {
    postsApi.getProfilePosts.mockResolvedValueOnce(response([]) as never)
    postsApi.create.mockResolvedValueOnce({ data: { ...post(5), text: "New post" }, context: { liked: false, vote: null, can_delete: true } } as never)
    const state = store()
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    render(<Provider store={state}><Posts /></Provider>)
    expect(await screen.findByText("Постов пока нет")).toBeInTheDocument()
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "New post" } })
    fireEvent.click(screen.getByRole("button", { name: "Опубликовать" }))
    expect(await screen.findByRole("article")).toHaveTextContent("New post")
    expect(postsApi.create).toHaveBeenCalledWith("New post")
    expect(screen.queryByText("Постов пока нет")).not.toBeInTheDocument()
})

test("Posts loads the next page through InfiniteScroll and stops when the list is exhausted", async () => {
    postsApi.getProfilePosts.mockResolvedValueOnce(response([3], true) as never).mockResolvedValueOnce(response([2]) as never)
    const state = store(false)
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    render(<Provider store={state}><Posts /></Provider>)
    await screen.findByText("Post 3")
    const observer = await loadNextPostsPage()
    expect(await screen.findByText("Post 2")).toBeInTheDocument()
    expect(screen.getAllByRole("article")).toHaveLength(2)
    expect(postsApi.getProfilePosts).toHaveBeenLastCalledWith("author", { id: 3 })
    expect(screen.queryByRole("button", { name: "Загрузить ещё" })).not.toBeInTheDocument()
    expect(postsObserver).toBeNull()
    act(() => { observer.callback([{ isIntersecting: true } as IntersectionObserverEntry], observer.observer) })
    expect(postsApi.getProfilePosts).toHaveBeenCalledTimes(2)
})

test("Posts does not fetch or display a composer without a profile", () => {
    const { container } = render(<Provider store={store()}><Posts /></Provider>)
    expect(container).toBeEmptyDOMElement()
    expect(postsApi.getProfilePosts).not.toHaveBeenCalled()
})

test("reply input preserves text on failure and clears it after success", async () => {
    const send = jest.fn().mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(undefined)
    render(<Provider store={store()}><CommentInput size="medium" defaultOpen onSend={send} /></Provider>)
    fireEvent.change(screen.getByRole("textbox"), { target: { value: "Reply draft" } })
    fireEvent.click(screen.getByRole("button", { name: "Отправить" }))
    expect(await screen.findByRole("alert")).toHaveTextContent("Текст сохранён")
    expect(screen.getByRole("textbox")).toHaveValue("Reply draft")
    await waitFor(() => expect(screen.getByRole("button", { name: "Отправить" })).toBeEnabled())
    fireEvent.click(screen.getByRole("button", { name: "Отправить" }))
    await waitFor(() => expect(screen.getByRole("textbox")).toHaveValue(""))
})

test("a failed comment vote does not update the displayed count", async () => {
    const state = store()
    state.dispatch(addComment({ data: { id: 11, text: "Comment", creator: profile, created_at: "2026-01-01", replies_count: 0, up_votes: 0, down_votes: 0 }, context: { viewer: { vote: null } } }))
    commentsApi.voteComment.mockRejectedValueOnce(new Error("Offline"))
    const result = await state.dispatch(voteComment({ commentId: 11, vote: 1 }))
    expect(result.meta.requestStatus).toBe("rejected")
    expect(state.getState().comments.comments.entities[11].comment.data.up_votes).toBe(0)
})
