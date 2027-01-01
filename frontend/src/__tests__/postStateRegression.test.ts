import { postsClientApi } from "@/features/post/api/client.api"
import { setAuthProfile } from "@/features/auth/states/auth-profile/auth-profile.slice"
import { fetchPosts, deletePost, setPostVote, publishPost } from "@/features/post/states/thunks"
import { receiveHomePosts } from "@/features/post/states/slice"
import { selectPostById, selectPostsFeed, selectPostPublishing, selectPostVoting } from "@/features/post/states/selectors"
import { selectAuthSnackbarOpen } from "@/features/global/states/app/slice"
import { makeStore } from "@/lib/state/store"
import type { Post, PostContext } from "@/types/post/post"

jest.mock("@/features/post/api/client.api", () => ({ postsClientApi: {
    getProfilePosts: jest.fn(), create: jest.fn(), remove: jest.fn(), setVote: jest.fn(),
} }))

const api = jest.mocked(postsClientApi)
const creator = { id: 1, slug: "author", name: "Автор", avatar: "", about: "", links: [], created_at: "2026-01-01", subscribers_count: 0 }
const post: Post = { id: 7, text: "Публикация", creator, created_at: "2026-01-01", likes_count: 0, dislikes_count: 0, comments_count: 0 }
const context: PostContext = { vote: null, liked: false, can_delete: false }
const response = (vote: PostContext["vote"] = null) => ({
    data: { ...post, likes_count: vote === 1 ? 1 : 0, dislikes_count: vote === -1 ? 1 : 0 },
    context: { ...context, vote, liked: vote === 1 }, metadata: null, pagination: null, permission: null,
})
const listResponse = (canDelete = false) => ({
    data: [post], context: [{ ...context, can_delete: canDelete }], metadata: { total_count: 1 },
    pagination: { cursor: {}, limit: 10, has_more: false }, permission: null,
})
const feed = { key: "author:1", slug: "author" }
function deferred<T>() {
    let resolve!: (value: T) => void
    let reject!: (error: Error) => void
    const promise = new Promise<T>((res, rej) => { resolve = res; reject = rej })
    return { promise, resolve, reject }
}
function setup() {
    const store = makeStore()
    store.dispatch(setAuthProfile({ ...creator, unread_notifications_count: 0, role: 0, is_verified: false }))
    store.dispatch(receiveHomePosts([{ data: post, context }]))
    return store
}
beforeEach(() => jest.resetAllMocks())

test("поздний ответ предыдущего профиля не перезаписывает права текущего", async () => {
    // Подготовка.
    const store = setup()
    const old = deferred<ReturnType<typeof listResponse>>()
    api.getProfilePosts.mockReturnValueOnce(old.promise).mockResolvedValueOnce(listResponse(false))
    const previousRequest = store.dispatch(fetchPosts(feed))
    // Действие.
    store.dispatch(setAuthProfile({ ...creator, id: 2 }))
    await store.dispatch(fetchPosts({ key: "author:2", slug: "author" }))
    old.resolve(listResponse(true))
    await previousRequest
    // Проверка.
    expect(selectPostById(store.getState(), post.id)?.context.can_delete).toBe(false)
    expect(selectPostsFeed(store.getState(), feed.key).status).toBe("idle")
})

test("смена профиля сразу очищает прежние оценки и права", () => {
    // Подготовка.
    const store = setup()
    // Действие.
    store.dispatch(setAuthProfile({ ...creator, id: 2 }))
    // Проверка.
    expect(selectPostById(store.getState(), post.id)).toBeUndefined()
})

test("запоздавшие списки профиля и главной не возвращают удалённый пост", async () => {
    // Подготовка.
    const store = setup()
    const pending = deferred<ReturnType<typeof listResponse>>()
    api.getProfilePosts.mockReturnValueOnce(pending.promise)
    api.remove.mockResolvedValueOnce({ data: null, context: null, metadata: null, pagination: null, permission: null })
    const loading = store.dispatch(fetchPosts(feed))
    // Действие.
    await store.dispatch(deletePost(post.id))
    pending.resolve(listResponse())
    await loading
    store.dispatch(receiveHomePosts([{ data: post, context }]))
    // Проверка.
    expect(selectPostById(store.getState(), post.id)).toBeUndefined()
    expect(selectPostsFeed(store.getState(), feed.key).ids).toEqual([])
})

test("не отправляет вторую оценку того же поста до завершения первой", async () => {
    // Подготовка.
    const store = setup()
    const pending = deferred<ReturnType<typeof response>>()
    api.setVote.mockReturnValueOnce(pending.promise)
    // Действие.
    const first = store.dispatch(setPostVote({ postId: post.id, vote: 1 }))
    await store.dispatch(setPostVote({ postId: post.id, vote: -1 }))
    // Проверка.
    expect(api.setVote).toHaveBeenCalledTimes(1)
    expect(selectPostVoting(store.getState(), post.id)).toBe(true)
    pending.resolve(response(1))
    await first
    expect(selectPostVoting(store.getState(), post.id)).toBe(false)
    expect(selectPostById(store.getState(), post.id)?.context.vote).toBe(1)
})

test("ошибка оценки снимает блокировку и позволяет повторить запрос", async () => {
    // Подготовка.
    const store = setup()
    api.setVote.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(response(-1))
    // Действие.
    await store.dispatch(setPostVote({ postId: post.id, vote: 1 }))
    // Проверка.
    expect(selectPostVoting(store.getState(), post.id)).toBe(false)
    expect(selectPostById(store.getState(), post.id)?.context.vote).toBeNull()
    await store.dispatch(setPostVote({ postId: post.id, vote: -1 }))
    expect(api.setVote).toHaveBeenCalledTimes(2)
    expect(selectPostById(store.getState(), post.id)?.context.vote).toBe(-1)
})

test("оценка другого поста не блокируется текущим запросом", async () => {
    // Подготовка.
    const store = setup()
    store.dispatch(receiveHomePosts([{ data: { ...post, id: 8 }, context }]))
    const pending = deferred<ReturnType<typeof response>>()
    api.setVote.mockReturnValueOnce(pending.promise).mockResolvedValueOnce({ ...response(-1), data: { ...response(-1).data, id: 8 } })
    // Действие.
    const first = store.dispatch(setPostVote({ postId: post.id, vote: 1 }))
    await store.dispatch(setPostVote({ postId: 8, vote: -1 }))
    // Проверка.
    expect(api.setVote).toHaveBeenCalledTimes(2)
    expect(selectPostById(store.getState(), 8)?.context.vote).toBe(-1)
    pending.resolve(response(1))
    await first
})

test("поздняя оценка отклоняется даже после возврата к прежнему профилю", async () => {
    // Подготовка.
    const store = setup()
    const pending = deferred<ReturnType<typeof response>>()
    api.setVote.mockReturnValueOnce(pending.promise)
    const voting = store.dispatch(setPostVote({ postId: post.id, vote: 1 }))
    // Действие.
    store.dispatch(setAuthProfile({ ...creator, id: 2 }))
    store.dispatch(setAuthProfile(creator))
    store.dispatch(receiveHomePosts([{ data: post, context }]))
    pending.resolve(response(1))
    await voting
    // Проверка.
    expect(selectPostById(store.getState(), post.id)?.context.vote).toBeNull()
})

test("гость получает запрос авторизации без отправки оценки", async () => {
    // Подготовка.
    const store = makeStore()
    // Действие.
    await store.dispatch(setPostVote({ postId: post.id, vote: 1 }))
    // Проверка.
    expect(api.setVote).not.toHaveBeenCalled()
    expect(selectAuthSnackbarOpen(store.getState())).toBe(true)
    expect(selectPostVoting(store.getState(), post.id)).toBe(false)
})

test("ответ публикации старого профиля не завершает публикацию нового", async () => {
    // Подготовка.
    const store = setup()
    const old = deferred<ReturnType<typeof response>>()
    const current = deferred<ReturnType<typeof response>>()
    api.create.mockReturnValueOnce(old.promise).mockReturnValueOnce(current.promise)
    const previous = store.dispatch(publishPost({ key: feed.key, text: "Текст поста" }))
    // Действие.
    store.dispatch(setAuthProfile({ ...creator, id: 2 }))
    const publishing = store.dispatch(publishPost({ key: "author:2", text: "Текст поста" }))
    old.resolve(response())
    await previous
    // Проверка.
    expect(selectPostPublishing(store.getState())).toBe(true)
    expect(selectPostById(store.getState(), post.id)).toBeUndefined()
    current.resolve(response())
    await publishing
    expect(selectPostPublishing(store.getState())).toBe(false)
    expect(selectPostsFeed(store.getState(), "author:2").ids).toEqual([post.id])
})


test("ошибка удаления сохраняет пост в состоянии и разрешает обновить список", async () => {
    // Подготовка.
    const store = setup()
    api.remove.mockRejectedValueOnce(new Error("forbidden"))
    api.getProfilePosts.mockResolvedValueOnce(listResponse())
    // Действие.
    await store.dispatch(deletePost(post.id))
    await store.dispatch(fetchPosts(feed))
    // Проверка.
    expect(selectPostById(store.getState(), post.id)?.data).toEqual(post)
    expect(selectPostsFeed(store.getState(), feed.key).ids).toEqual([post.id])
})
