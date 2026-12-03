import KanwooReader from "@/features/reader/components/KaReader"
import { Entity } from "@/lib/types/Entity.type"
import { Chapter } from "../types/chapter.type"
import { ChapterContext } from "../types"

export default function ChapterPage({
    chapter
}: {
    chapter: Entity<Chapter, ChapterContext>
}) {
    return (
        <KanwooReader
            initChapter={chapter}
        />
    )
}