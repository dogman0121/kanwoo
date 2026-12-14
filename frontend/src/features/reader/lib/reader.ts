import PageLoader from "./page-loader";
import { readerClientAPI } from "../api/client.api";
import { chapterClientApi } from "@/features/chapter/api/client.api";
import { ReaderMode } from "@/features/types/reader-mode";
import { ReadingProgress, ReadingProgressContext } from "@/types/reading-progress";
import { Entity } from "@/lib/types/Entity.type";
import { ReadingModeEnum } from "@/features/translations/entities/reading-mode.enum";
import ReadingSessionController from "./session-controller";
import { Chapter } from "@/features/chapter/types/chapter.type";
import { ChapterContext } from "@/features/chapter/types";

export type ReaderChapter = Entity<Chapter, ChapterContext>

export interface ReaderProps {
    pageLoader: PageLoader;
    sessionController: ReadingSessionController
}

export enum ReaderEventsType {
    CHAPTER_LOADED = "chapterLoaded",
    INITIALIZED = "initialized",
}

// 1. Payload каждой события — без обёртки { type, value }
export type ReaderEventPayloads = {
    [ReaderEventsType.INITIALIZED]: {
        chapter: Entity<Chapter, ChapterContext>,
        progress: Entity<ReadingProgress, ReadingProgressContext> | null
    }
    [ReaderEventsType.CHAPTER_LOADED]: Entity<Chapter, ChapterContext>
};

// 2. Итоговый event-объект (то, что прилетает в handler)
export type ReaderEvent<K extends ReaderEventsType = ReaderEventsType> = {
    value: ReaderEventPayloads[K]
};

// 3. Хелпер для handler'а
export type ReaderEventHandler<K extends ReaderEventsType> = (
    event: ReaderEvent<K>
) => void;

// (сохраняем старые экспорты, если они где-то используются)
export type InitilizedEvent = ReaderEvent<ReaderEventsType.INITIALIZED>
export type ChapterLoadedEvent = ReaderEvent<ReaderEventsType.CHAPTER_LOADED>

class Reader {
    pageLoader: PageLoader
    sessionController: ReadingSessionController

    defaultReadingMode?: ReadingModeEnum
    currPageNumber?: number
    currChapterID?: number
    private destroyed = false

    // Внутри храним как any — снаружи всё типизировано
    private eventsHandlers: Map<
        ReaderEventsType,
        Set<(event: any) => void>
    > = new Map();

    constructor({ pageLoader, sessionController }: ReaderProps) {
        this.pageLoader = pageLoader;
        this.sessionController = sessionController
    }

    async initializeWithChapterID({ chapterID, mode }: { chapterID: number, mode: ReaderMode }) {
        const chapter = await readerClientAPI.getChapter(chapterID)
        await this.initializeWithChapter({ chapter, mode })
    }

    private async loadChapterMedia(chapter: ReaderChapter): Promise<ReaderChapter> {
        const media = await chapterClientApi.getMedia(chapter.data.id)
        return { ...chapter, data: { ...chapter.data, ...media.data } }
    }

    async initializeWithChapter({ chapter, mode }: { chapter: ReaderChapter, mode: ReaderMode }) {
        if (this.destroyed) return

        if (!chapter.data.pages) {
            chapter = await this.loadChapterMedia(chapter)
            if (this.destroyed) 
                return
        }

        const pages = chapter.data.pages
        if (!pages?.length) throw new Error("Missing chapter pages")

        const progress = await this.sessionController.initialize({
            mode: mode,
            chapterID: chapter.data.id,
            translationID: chapter.context?.translation.id!
        })
        if (this.destroyed) return

        this.pageLoader.initialize({
            mode: mode,
            chapterID: chapter.data.id,
            pages,
        })


        this.pageLoader.setPage(chapter.data.id, progress?.data.page || 0)
        this.currChapterID = chapter.data.id
        this.defaultReadingMode = chapter.context?.translation.default_reading_mode.id!

        // TS проверит, что value соответствует ReaderEventsType.INITIALIZED
        this.dispatchEvent(ReaderEventsType.INITIALIZED, {
            chapter: chapter,
            progress: progress,
        });
    }

    setPage(chapterID: number, pageNumber: number, procent: number, isFinished: boolean = false) {
        this.pageLoader.setPage(chapterID, pageNumber)
        this.sessionController.setProgress(chapterID, pageNumber, procent, isFinished)
    }

    appendChapter(chapter: ReaderChapter) {
        if (this.destroyed) return

        this.pageLoader?.addChapter(chapter.data.id, chapter.data.pages!)

        this.dispatchEvent(ReaderEventsType.CHAPTER_LOADED, chapter)
    }

    getPageLoader() {
        return this.pageLoader;
    }

    getReadingSessionController() {
        return this.sessionController;
    }

    dispatchEvent<K extends ReaderEventsType>(
        type: K,
        value: ReaderEventPayloads[K]
    ) {
        const event: ReaderEvent<K> = { value };
        const handlers = this.eventsHandlers.get(type);

        if (!handlers) return;
        for (const handler of handlers) handler(event);
    }

    addEventListener<K extends ReaderEventsType>(
        type: K,
        handlerFn: ReaderEventHandler<K>
    ) {
        let handlers = this.eventsHandlers.get(type);
        if (!handlers) {
            handlers = new Set();
            this.eventsHandlers.set(type, handlers);
        }
        handlers.add(handlerFn as (event: any) => void);
    }

    removeEventListener<K extends ReaderEventsType>(
        type: K,
        handlerFn: ReaderEventHandler<K>
    ) {
        this.eventsHandlers.get(type)?.delete(handlerFn as (event: any) => void);
    }

    destroy() {
        this.destroyed = true;
        this.pageLoader?.destroy();
        this.eventsHandlers.clear();
    }

    getReadingMode() {
        return this.defaultReadingMode || ReadingModeEnum.VERTICAL
    }
}

export default Reader;
