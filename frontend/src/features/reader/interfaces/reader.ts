import { Chapter } from "@/types/chapter"
import Page from "@/types/chapter/page"

export enum ReadingEventType {
    PROGRESS_CHANGED = "progress_changed",
    CHAPTER_READING_FINISHED = "chapter_reading_finished",
    CHAPTER_CHANGED = "chapter_changed",
    LOAD_NEXT_CHAPTER = "load_next_chapter"
}

export type ReadingEvent<T> = {
    value: T
}

export type ProgressChangedEvent = ReadingEvent<{
    chapter: Chapter,
    chapterIdx: number,
    page: Page,
    pageNumber: number,
    procent: number
}>

export type ProcentChangedEvent = ReadingEvent<{
    procent: number,
    chapter: Chapter
}>

export type ChapterReadingFinishedEvent = ReadingEvent<{
    chapter: Chapter
}>

export type LoadNextChapterEvent = ReadingEvent<{
    chapter: Chapter
}>

export interface ReaderVariantHandlers {
    onProgressChanged?: (event: ProgressChangedEvent) => void
    onLoadNextChapter?: (event: LoadNextChapterEvent) => void
    onChapterReadingFinished?: (event: ChapterReadingFinishedEvent) => void
}

export interface ReaderAutoScrollProps {
    autoScrollRunning: boolean
    autoScrollSpeed: number
    onAutoScrollEnd: () => void
}

export default interface ReaderVariantProps extends ReaderVariantHandlers, ReaderAutoScrollProps {
    autoScrollEnabled: boolean
    infinityChapter: boolean
    pageNumbers: boolean
}
