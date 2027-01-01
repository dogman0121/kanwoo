"use client"

import { clientFetch } from "@/lib/fetch/client-fetch.util"
import encodeCursor from "@/lib/fetch/encode-cursor.util"
import type { CursorPagination } from "@/lib/fetch/api-response.types"
import type { Post, PostContext } from "@/types/post/post"

export const postsClientApi = {
    getProfilePosts: (slug: string, cursor?: Record<string, unknown> | null) => {
        const params = new URLSearchParams({ limit: "10" })
        if (cursor) params.set("cursor", encodeCursor(cursor))
        return clientFetch.get<Post[], { total_count: number }, PostContext[], CursorPagination>(
            `/profiles/${encodeURIComponent(slug)}/posts?${params}`,
        )
    },
    create: (text: string) => clientFetch.post<Post, null, PostContext>("/posts", {
        body: JSON.stringify({ text }),
    }, { use_json: true }),
    remove: (postId: number) => clientFetch.delete(`/posts/${postId}`),
    setVote: (postId: number, vote: -1 | 1) => clientFetch.patch<Post, null, PostContext>(`/posts/${postId}/votes`, {
        body: JSON.stringify({ vote }),
    }, { use_json: true }),
}
