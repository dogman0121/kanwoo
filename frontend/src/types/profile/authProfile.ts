import type { Link } from "./link"

export type AuthProfile = {
    cover?: string | null
    id: number,
    avatar: string
    slug: string
    name: string
    about: string,
    links: Link[],
    unread_notifications_count: number,
    subscribers_count: number,
    role: number,
    is_verified: boolean,
    created_at: string
}
