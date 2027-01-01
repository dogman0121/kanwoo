import type { ReadingSave } from "@/features/progress/types/reading-save.type"

export type Context = {
    viewer: {
        collections: number[]
    } | null,
    progress?: ReadingSave | null
}
