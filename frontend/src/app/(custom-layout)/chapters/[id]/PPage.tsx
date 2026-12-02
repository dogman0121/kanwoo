"use client"

import type { ReaderChapter } from "@/features/reader/lib/reader"
import ChapterPage from "@/features/chapter/pages/ChapterPage";

export default function PPage({
    chapter
}: {
    chapter: ReaderChapter
}) {

    return (
        <ChapterPage 
            chapter={chapter}
        />
    )
}