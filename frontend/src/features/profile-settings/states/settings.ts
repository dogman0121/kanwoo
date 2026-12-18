import { createAsyncThunk } from "@reduxjs/toolkit"
import { clientFetch } from "@/lib/fetch/client-fetch.util"
import { ApiError } from "@/lib/fetch/api-response.types"
import { selectAuthProfile, setAuthProfile } from "@/features/auth/states/auth-profile/auth-profile.slice"
import type { AuthProfile } from "@/types/profile"

export type Preferences = {
    profile_id: number
    profile_new_subscriptions: boolean
    comment_replies: boolean
    comment_likes: boolean
    translation_new_chapters: boolean
}

export type ProfileFields = Pick<AuthProfile, "name" | "slug" | "about" | "links"> & {
    avatar: string | File | null
    cover: string | File | null
}

const path = "/profiles/me/settings/notifications"

export const loadPreferences = createAsyncThunk("profileSettings/load", async (id: number) => {
    const { data } = await clientFetch.get<Preferences>(path)
    if (data.profile_id !== id) throw new Error("profile_changed")
    return data
})

export const savePreferences = createAsyncThunk("profileSettings/save", async (values: Preferences) => {
    const response = await clientFetch.patch<Preferences>(path, { body: JSON.stringify(values) }, { use_json: true })
    return response.data
})

export function profileBody(profile: AuthProfile, values: ProfileFields) {
    const body = new FormData()
    function action(key: "cover" | "avatar") {
        const value = values[key]
        if (value instanceof File) {
            body.set(key, value)
            return "update"
        }
        return !value && profile[key] ? "remove" : "keep"
    }
    body.set("data", JSON.stringify({
        profile_id: profile.id, name: values.name.trim(), slug: values.slug,
        about: values.about, links: values.links.map(({ name, link }) => ({ name, link })),
        avatar: action("avatar"), cover: action("cover"),
    }))
    return body
}

export const saveProfile = createAsyncThunk(
    "profileSettings/update",
    async ({ profile, values }: { profile: AuthProfile, values: ProfileFields }, api) => {
        try {
            const { data } = await clientFetch.put<AuthProfile>("/profiles/me", { body: profileBody(profile, values) })
            const current = selectAuthProfile(api.getState() as Parameters<typeof selectAuthProfile>[0])
            if (current?.id === data.id) api.dispatch(setAuthProfile({ ...current, ...data }))
            return data
        } catch (error) {
            return api.rejectWithValue(error instanceof ApiError ? error.code : "failed")
        }
    }
)
