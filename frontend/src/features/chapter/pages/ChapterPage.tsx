import KanwooReader from "@/features/reader/components/KaReader"
import { Entity } from "@/lib/types/Entity.type"
import { ChapterInfo } from "../types/chapter.type"
import { ChapterContext } from "../types"

export default function ChapterPage({
    chapter
}: {
    chapter: Entity<ChapterInfo, ChapterContext>
}) {
    return (
        <KanwooReader
            initChapter={chapter}
        />
    )
}
