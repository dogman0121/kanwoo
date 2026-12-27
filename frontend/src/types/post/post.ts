import { Profile } from "../profile"

export type Post = {
    id: number,
    text: string,
    creator: Profile,
    created_at: string,
    likes_count: number,
    dislikes_count: number,
    comments_count: number
}

export type PostContext = { liked: boolean, vote: -1 | 1 | null, can_delete: boolean }
