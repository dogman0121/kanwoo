import Language from "@/types/language"
import Privacy from "@/types/privacy"
import { Profile } from "@/types/profile"

export type Adult = {
    id: number,
    name: string
}

export type Genre = {
    id: number,
    name: string
}

export type NameTranslation = {
    lang: Language,
    name: string
}

export type Status = {
    id: number,
    name: string
}

export type Type = {
    id: number,
    name: string
}

export type Poster = {
    orig: string,
    large: string,
    medium: string,
    small: string,
    thumbnail: string,
}

export type Stats = {
    views: number,
    saves: number,
    comments: number
}

export type MangaShort = {
    id: number,
    slug: string,
    name: string,
    poster: Poster | null,
    type: Type | null,
    year: number | null,
    status: Status | null,
    adult: Adult | null
}

export type Manga = MangaShort & {
    name_translations: NameTranslation[],
    description: string,
    background_url: string | null,
    genres: Genre[]
    promo_name_url: string | null,
    promo_logo_url: string | null,
    promo_background_url: string | null,
    privacy: Privacy,
    stats: Stats | null,
    creator: Profile,
    author: Profile | null,
    created_at: string,
}
