import { Entity } from "@/lib/types/Entity.type";
import { chaptersAdapter } from "./adapters";
import { Chapter, ChapterContext } from "@/types/chapter";

export type ChapterEntity = Entity<Chapter, ChapterContext>

export interface KanwooReaderStateWithoutAdapter {
    currPageNumber: number,
    currChapterInd: number,
    currProcent: number,
    initialized: boolean
}

export const initialStateWithoutAdapter: KanwooReaderStateWithoutAdapter = {
    currPageNumber: 0,
    currChapterInd: 0,
    currProcent: 0,
    initialized: false
}

export const initialState = chaptersAdapter.getInitialState(initialStateWithoutAdapter)

export type KanwooReaderState = typeof initialState

export type RootState = {
    reader: {reader: KanwooReaderState}
}