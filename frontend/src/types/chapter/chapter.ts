import Privacy from "../privacy";
import { Profile } from "../profile";
import { ReferenceEntity } from "../reference-entity";
import Page from "./page";

export type ChapterShort = {
    id: number,
    chapter: number,
    name: string,
    pages_count: number,
    extra_number: null | number
}

export type Chapter = ChapterShort & {
    main_color?: string | null,
    background_color_map?: string | null,
    privacy: Privacy,
    pages?: Page[],
    created_at: string,
    creator: Profile,
    prev_chapter_id: number,
    next_chapter_id: number,
    default_alignment: ReferenceEntity
}
