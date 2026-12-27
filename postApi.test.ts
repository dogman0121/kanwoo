import { commentsClientApi } from "@/features/comment/api/client.api"
import { postsClientApi } from "@/features/post/api/client.api"
import { clientFetch } from "@/lib/fetch/client-fetch.util"

jest.mock("@/lib/fetch/client-fetch.util", () => ({ clientFetch: {
    get: jest.fn(), post: jest.fn(), put: jest.fn(), delete: jest.fn(), patch: jest.fn(),
} }))

beforeEach(() => jest.clearAllMocks())

test("comments send the Flask target field and JSON text", async () => {
    await commentsClientApi.addComment("post", 42, "Hello")
    expect(clientFetch.post).toHaveBeenCalledWith("/comments", { body: JSON.stringify({ post_id: 42, text: "Hello" }) }, { use_json: true })
    await commentsClientApi.getComments("post", 42)
    expect(clientFetch.get).toHaveBeenCalledWith("/comments?post_id=42")
    await commentsClientApi.getPreview("manga", "a-slug")
    expect(clientFetch.get).toHaveBeenCalledWith("/comments/preview?manga_id=a-slug")
})

test("post mutations use shared CSRF request methods", async () => {
    await postsClientApi.create("Hello")
    expect(clientFetch.post).toHaveBeenCalledWith("/posts", { body: JSON.stringify({ text: "Hello" }) }, { use_json: true })
    await postsClientApi.setLike(42, true)
    expect(clientFetch.put).toHaveBeenCalledWith("/posts/42/likes")
    await postsClientApi.setLike(42, false)
    expect(clientFetch.delete).toHaveBeenCalledWith("/posts/42/likes")
    await postsClientApi.remove(42)
    expect(clientFetch.delete).toHaveBeenCalledWith("/posts/42")
    for (const vote of [1, -1] as const) {
        await postsClientApi.setVote(42, vote)
        expect(clientFetch.patch).toHaveBeenLastCalledWith("/posts/42/votes", { body: JSON.stringify({ vote }) }, { use_json: true })
    }
})
