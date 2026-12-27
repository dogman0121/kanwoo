import React from "react"
import "@testing-library/jest-dom"
import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { combineReducers, configureStore } from "@reduxjs/toolkit"
import { Provider } from "react-redux"
import postsReducer, { fetchPosts, publishPost, setPostVote, deletePost, fetchPostComments, publishPostComment } from "@/features/post/states/slice"
import { postsClientApi } from "@/features/post/api/client.api"
import { commentsClientApi } from "@/features/comment/api/client.api"
import { commentsReducer } from "@/features/comment/states/reducer"
import PostsInput from "@/features/post/components/PostsInput"
import PostsCard from "@/features/post/components/PostsCard"
import PostAction from "@/features/post/components/PostAction"
import Posts from "@/features/profile/components/Posts"
import pageReducer, { initProfile } from "@/lib/state/features/profile-page/page/slice"
import CommentInput from "@/features/comment/components/ui/CommentInput"
import { addComment, voteComment } from "@/features/comment/states/comments/slice"
import appReducer from "@/features/global/states/app/slice"

jest.mock("@/features/post/api/client.api")
jest.mock("@/features/comment/api/client.api")
jest.mock("uuid", () => ({ v4: () => "test-id" }))

const profile = { id: 7, slug: "author", name: "Author", avatar: "", about: "", links: [], created_at: "2026-01-01", subscribers_count: 0 }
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
    auth: () => ({ authProfile: { profile: { profile: signedIn ? profile : null } } }),
} })
const postsApi = postsClientApi as jest.Mocked<typeof postsClientApi>
const commentsApi = commentsClientApi as jest.Mocked<typeof commentsClientApi>
beforeEach(() => jest.clearAllMocks())

test("post skeletons stay visible until loading finishes and preserve existing cards during pagination", async () => {
    let finish!: (value: ReturnType<typeof response>) => void
    postsApi.getProfilePosts.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }) as never)
    const state = store(false)
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    render(<Provider store={state}><Posts /></Provider>)

    const loading = screen.getByRole("status", { name: "Загрузка постов" })
    expect(loading.children).toHaveLength(2)
    for (const card of Array.from(loading.children)) {
        expect(card).toHaveAttribute("aria-hidden", "true")
        expect(card.querySelectorAll(".MuiSkeleton-circular")).toHaveLength(2)
        expect(card.querySelectorAll(".MuiSkeleton-text")).toHaveLength(5)
        expect(card.querySelectorAll(".MuiSkeleton-rounded")).toHaveLength(2)
    }
    expect(screen.queryByText("Постов пока нет")).not.toBeInTheDocument()
    await act(async () => { finish(response([3], true)) })
    expect(screen.queryByRole("status")).not.toBeInTheDocument()

    postsApi.getProfilePosts.mockImplementationOnce(() => new Promise(resolve => { finish = resolve }) as never)
    fireEvent.click(screen.getByRole("button", { name: "Загрузить ещё" }))
    expect(screen.getByRole("status", { name: "Загрузка постов" })).toBeInTheDocument()
    expect(screen.getByRole("article")).toHaveTextContent("Post 3")
    expect(screen.queryByRole("button", { name: "Загрузить ещё" })).not.toBeInTheDocument()
    await act(async () => { finish(response([2])) })
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
    expect(screen.getAllByRole("article")).toHaveLength(2)
})

test("retry keeps skeletons until the request fails and then restores the retry action", async () => {
    postsApi.getProfilePosts.mockRejectedValueOnce(new Error("Offline"))
    const state = store(false)
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    render(<Provider store={state}><Posts /></Provider>)
    const retry = await screen.findByRole("button", { name: "Повторить" })
    await waitFor(() => expect(retry).toBeEnabled())
    let fail!: (reason: Error) => void
    postsApi.getProfilePosts.mockImplementationOnce(() => new Promise((_resolve, reject) => { fail = reject }) as never)
    fireEvent.click(retry)
    expect(screen.getByRole("status", { name: "Загрузка постов" })).toBeInTheDocument()
    await act(async () => { fail(new Error("Still offline")) })
    expect(screen.queryByRole("status")).not.toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Повторить" })).toBeEnabled()
})

test("pagination deduplicates posts, refresh drops deleted records, and likes change only after success", async () => {
    const state = store()
    postsApi.getProfilePosts.mockResolvedValueOnce(response([3, 2], true) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author" }))
    postsApi.getProfilePosts.mockResolvedValueOnce(response([2, 1]) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author", more: true }))
    expect(postsApi.getProfilePosts).toHaveBeenLastCalledWith("author", { id: 2 })
    expect(state.getState().posts.feeds["author:7"].ids).toEqual([3, 2, 1])
    postsApi.setVote.mockRejectedValueOnce(new Error("Offline"))
    await state.dispatch(setPostVote({ id: 3, vote: 1 }))
    expect(state.getState().posts.entities[3].data.likes_count).toBe(0)
    expect(state.getState().posts.busy[3]).toBe(false)
    expect(state.getState().global.app.ui.snackbar).toEqual({
        open: true, context: { type: "error", message: "Не удалось изменить оценку. Попробуйте ещё раз." },
    })
    postsApi.setVote.mockResolvedValueOnce({ data: { ...post(3), likes_count: 1 }, context: { liked: true, vote: 1, can_delete: true } } as never)
    await state.dispatch(setPostVote({ id: 3, vote: 1 }))
    expect(state.getState().posts.entities[3].context.liked).toBe(true)
    postsApi.getProfilePosts.mockResolvedValueOnce(response([3]) as never)
    await state.dispatch(fetchPosts({ key: "author:7", slug: "author" }))
    expect(state.getState().posts.feeds["author:7"].ids).toEqual([3])
})

test("publication and deletion update feeds after confirmed API success", async () => {
    const state = store()
    postsApi.create.mockResolvedValueOnce({ data: post(5), context: { liked: false, vote: null, can_delete: true } } as never)
    await state.dispatch(publishPost({ key: "author:7", text: "Post 5" }))
    expect(state.getState().posts.feeds["author:7"].ids).toEqual([5])
    postsApi.remove.mockRejectedValueOnce(new Error("No"))
    await state.dispatch(deletePost(5))
    expect(state.getState().posts.feeds["author:7"].ids).toEqual([5])
    expect(state.getState().global.app.ui.snackbar).toEqual({
        open: true, context: { type: "error", message: "Не удалось удалить пост. Попробуйте ещё раз." },
    })
    postsApi.remove.mockResolvedValueOnce({} as never)
    await state.dispatch(deletePost(5))
    expect(state.getState().posts.feeds["author:7"].ids).toEqual([])
})

test("post comments populate the shared comment and thread stores", async () => {
    const state = store()
    postsApi.create.mockResolvedValueOnce({ data: post(5), context: { liked: false, vote: null, can_delete: true } } as never)
    await state.dispatch(publishPost({ key: "author:7", text: "Post 5" }))
    const comment = { id: 11, text: "Comment", creator: profile, created_at: "2026-01-01", up_votes: 0, down_votes: 0, replies_count: 0 }
    commentsApi.getComments.mockResolvedValueOnce({ data: [comment], context: [{ viewer: { vote: null } }], pagination: { cursor: { id: 11 }, has_more: false, limit: 10 } } as never)
    await state.dispatch(fetchPostComments({ key: "5:7", postId: 5 }))
    expect(commentsApi.getComments).toHaveBeenCalledWith("post", 5, undefined, 10)
    expect(state.getState().comments.comments.entities[11].comment.data.text).toBe("Comment")
    expect(state.getState().comments.threads.entities[11].rootCommentId).toBe(11)
    commentsApi.addComment.mockResolvedValueOnce({ data: { ...comment, id: 12 }, context: { viewer: { vote: null } } } as never)
    await state.dispatch(publishPostComment({ key: "5:7", postId: 5, text: "Comment" }))
    expect(state.getState().posts.comments["5:7"].ids).toEqual([12, 11])
    expect(state.getState().posts.entities[5].data.comments_count).toBe(1)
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
    expect(state.getState().posts.feeds["author:7"].ids).toEqual([])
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

test("card actions open and close post comments", async () => {
    const state = store(false)
    postsApi.getProfilePosts.mockResolvedValueOnce(response([5]) as never)
    await state.dispatch(fetchPosts({ key: "author:guest", slug: "author" }))
    commentsApi.getComments.mockResolvedValueOnce({ data: [], context: [], pagination: { cursor: null, has_more: false, limit: 10 } } as never)
    render(<Provider store={state}><PostsCard id={5} /></Provider>)
    const button = screen.getByRole("button", { name: "Комментарии к посту" })
    expect(button).toHaveAttribute("aria-expanded", "false")
    expect(within(screen.getByRole("group", { name: "Комментарии поста" })).getByText("0")).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Комментарии" })).not.toBeInTheDocument()
    fireEvent.click(button)
    expect(button).toHaveAttribute("aria-expanded", "true")
    expect(await screen.findByText("Здесь пока нет комментариев. Начните обсуждение.")).toBeInTheDocument()
    expect(commentsApi.getComments).toHaveBeenCalledWith("post", 5, undefined, 10)
    fireEvent.click(button)
    expect(button).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByRole("heading", { name: "Комментарии" })).not.toBeInTheDocument()
})

test("pending post actions prevent another like while allowing comments", () => {
    const onVoteUp = jest.fn()
    const onVoteDown = jest.fn()
    const onToggleComments = jest.fn()
    render(<PostAction userVote={null} likesCount={3} commentsCount={2} commentsOpen={false} pending onVoteUp={onVoteUp} onVoteDown={onVoteDown} onToggleComments={onToggleComments} />)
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
    expect(onToggleComments).toHaveBeenCalledTimes(1)
})

test.each([1, -1] as const)("vote thunk notifies guests without calling the API: %s", async vote => {
    const state = store(false)
    const result = await state.dispatch(setPostVote({ id: 5, vote }))
    expect(result.meta.requestStatus).toBe("rejected")
    expect(state.getState().global.app.ui.authSnackbarOpen).toBe(true)
    expect(state.getState().global.app.ui.snackbar.open).toBe(false)
    expect(postsApi.setVote).not.toHaveBeenCalled()
    expect(state.getState().posts.entities[5]).toBeUndefined()
    expect(state.getState().posts.busy[5]).toBe(false)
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
    expect(state.getState().posts.entities[5].data.dislikes_count).toBe(0)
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

test("feed can retry loading after an API error", async () => {
    postsApi.getProfilePosts.mockRejectedValueOnce(new Error("Offline")).mockResolvedValueOnce(response([]) as never)
    const state = store()
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    render(<Provider store={state}><Posts /></Provider>)
    fireEvent.click(await screen.findByRole("button", { name: "Повторить" }))
    expect(await screen.findByText("Постов пока нет")).toBeInTheDocument()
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

test("Posts loads the next page through the list button", async () => {
    postsApi.getProfilePosts.mockResolvedValueOnce(response([3], true) as never).mockResolvedValueOnce(response([2]) as never)
    const state = store(false)
    state.dispatch(initProfile({ profile, profileContext: { viewer: { is_subscribed: false } } }))
    render(<Provider store={state}><Posts /></Provider>)
    fireEvent.click(await screen.findByRole("button", { name: "Загрузить ещё" }))
    expect(await screen.findByText("Post 2")).toBeInTheDocument()
    expect(screen.getAllByRole("article")).toHaveLength(2)
    expect(postsApi.getProfilePosts).toHaveBeenLastCalledWith("author", { id: 3 })
    expect(screen.queryByRole("button", { name: "Загрузить ещё" })).not.toBeInTheDocument()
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
