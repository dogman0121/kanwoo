import { MangaShort } from "../manga/manga"
import { TranslationShort } from "../translation"
import { ReferenceEntity } from "../reference-entity"

export type Context = {
    viewer: Record<string, unknown>
    manga: MangaShort,
    translation: TranslationShort & { default_reading_mode: ReferenceEntity, main_color?: string | null }
}
