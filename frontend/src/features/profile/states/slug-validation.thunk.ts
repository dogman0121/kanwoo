import { createAsyncThunk } from "@reduxjs/toolkit"
import { profileClientApi } from "@/lib/fetch/features/profile/client.api"

export const checkProfileSlug = createAsyncThunk(
    "profile/checkSlug",
    async (slug: string) => {
        const response = await profileClientApi.checkProfileSlug(slug)

        return response.data.available === true
    }
)
