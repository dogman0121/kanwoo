import { clientFetch } from "@/lib/fetch/client-fetch.util"
import type { PagePagination } from "@/lib/fetch/api-response.types"
import type AdminManga from "@/types/admin/manga/manga"
import type AdminMangaModerationStatus from "@/types/admin/manga/moderationStatus"
import type { Profile } from "@/types/profile"

const mangaPath = (slug: string) => `/admin/manga/${encodeURIComponent(slug)}`

export const adminClientApi = {
    getMangaList: (query: string, page: number, statuses: string[], signal?: AbortSignal) => {
        const params = new URLSearchParams({ query, page: String(page) })
        statuses.forEach(status => params.append("status", status))
        return clientFetch.get<AdminManga[], null, null, PagePagination>(`/admin/manga?${params}`, { signal })
    },
    getManga: (slug: string, signal?: AbortSignal) =>
        clientFetch.get<AdminManga>(mangaPath(slug), { signal }),
    createManga: (body: FormData) =>
        clientFetch.post<AdminManga>("/admin/manga", { body }),
    updateManga: (slug: string, body: FormData) =>
        clientFetch.put<AdminManga>(mangaPath(slug), { body }),
    moderateManga: (slug: string, status: number, message: string) =>
        clientFetch.put<AdminMangaModerationStatus>(mangaPath(slug) + "/moderation-status", {
            body: JSON.stringify({ status_type: status, message }),
        }, { use_json: true }),
    getProfiles: (query: string, page: number) =>
        clientFetch.get<Profile[], null, null, PagePagination>(
            `/admin/profiles?${new URLSearchParams({ query, page: String(page) })}`,
        ),
    createProfile: (body: FormData) =>
        clientFetch.post<Profile>("/admin/profiles", { body }),
}
