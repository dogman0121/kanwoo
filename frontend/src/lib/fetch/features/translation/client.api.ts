import { Chapter, ChapterContext } from "@/types/chapter"
import type { Translation, TranslationContext } from "@/types/translation"
import { clientFetch } from "../../client-fetch.util"

export const translationClientApi = {
    getChapters: async (translationId: number) => {
        const response = await clientFetch.get<Chapter[], null, ChapterContext[]>(`/translations/${translationId}/chapters`)

        return response
    },

    getSubscription: async (translationId: number) => {
        const { context } = await clientFetch.get<Translation, null, TranslationContext>(`/translations/${translationId}`)
        return context.viewer.is_subscribed
    },

    setSubscription: async (translationId: number, subscribed: boolean) => {
        const url = `/translations/${translationId}/subscriptions`
        if (subscribed) {
            await clientFetch.post(url)
        } else {
            await clientFetch.delete(url)
        }
    }
}
