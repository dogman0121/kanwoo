import { createSelector } from "@reduxjs/toolkit"
import { chaptersAdapter } from "./adapters"
import { ChapterEntity, RootState } from "./state"
import { getNextPage, getPrevPage } from "./utils"
import { Chapter } from "@/types/chapter"


// Adapter selectors
export const {
    selectById: selectChapterBlockById,
    selectAll: selectChaptersBlock
} = chaptersAdapter.getSelectors((state: RootState) => state.reader.reader)

export const selectChapters = createSelector(
    [selectChaptersBlock],
    (chaptersStates: ChapterEntity[]) => {
        return chaptersStates.map(c => c.data)
    }
)


export const selectCurrentChapterId = (state: RootState) => {
    return state.reader.reader.ids[state.reader.reader.currChapterInd]
}
export const selectChapterIndex = (state: RootState, chapterId: number) => {
    const chaptersStates = selectChaptersBlock(state)

    const chapterIdx = chaptersStates.findIndex(chapter => chapter.data.id == chapterId)
    if (chapterIdx == -1) 
        throw new Error("Current chapter is not in chapters list")

    return chapterIdx
}
export const selectCurrentChapterIndex = (state: RootState) => {
    return state.reader.reader.currChapterInd

}
export const selectCurrentChapter = (state: RootState) => {
    const currentChapterId = state.reader.reader.ids[state.reader.reader.currChapterInd]
    if (currentChapterId)
        return selectChapterBlockById(state, currentChapterId).data

    return null
}

export const selectCurrentChapterBlock = (state: RootState) => {
    const currentChapterId = state.reader.reader.ids[state.reader.reader.currChapterInd]
    if (currentChapterId)
        return selectChapterBlockById(state, currentChapterId)

    return null
}

export const selectChapterBackgroundColor = (state: RootState, chapterId: number) => {
    const chapter = selectChapterBlockById(state, chapterId)
    return chapter?.data.main_color || chapter?.context?.translation.main_color || "#FFFFFF"
}

export const selectChapterDefaultReadingMode = (state: RootState, chapterId: number) => {
    return selectChapterBlockById(state, chapterId)?.context?.translation.default_reading_mode?.id
}

export const selectCurrentChapterBackgroundColor = (state: RootState) => {
    const chapterId = selectCurrentChapterId(state)
    return chapterId == null ? "#FFFFFF" : selectChapterBackgroundColor(state, chapterId)
}

export const selectPrevChapter = createSelector(
    [selectChapters, selectCurrentChapterIndex],
    (
        chapters: Chapter[], 
        currentChapterIdx: number | null
    ) => {
        if (currentChapterIdx && currentChapterIdx > 0)
            return chapters[currentChapterIdx-1]

        return null
    }
)
export const selectNextChapter = createSelector(
    [selectChapters, selectCurrentChapterIndex],
    (
        chapters: Chapter[], 
        currentChapterIdx: number | null
    ) => {
        if (currentChapterIdx && currentChapterIdx < chapters.length-1)
            return chapters[currentChapterIdx+1]

        return null
    }
)

export const selectCurrentPageNumber = (state: RootState) => {
    return state.reader.reader.currPageNumber
}

export const selectCurrentPage = createSelector(
    [selectCurrentChapter, selectCurrentPageNumber],
    (currChapter: Chapter | null, currPageNumber: number) => {
        if (!currChapter) return null

        return currChapter.pages![currPageNumber]
    }
)

export const selectPrevPage = createSelector(
    [selectChapters, selectCurrentChapterIndex, selectCurrentPageNumber], 
    (chapters: Chapter[], currChapterIdx: number, currPageNumber: number) => {
        if (!chapters.length) return null
        
        const {page} = getPrevPage(chapters, currChapterIdx, currPageNumber)
        return page
    }
)

export const selectPrevPageNumber = createSelector(
    [selectChapters, selectCurrentChapterIndex, selectCurrentPageNumber], 
    (chapters: Chapter[], currChapterIdx: number, currPageNumber: number) => {
        if (!chapters.length) return null
        const {idx} = getPrevPage(chapters, currChapterIdx, currPageNumber)
        return idx
    }
)

export const selectHasPrevPage = createSelector(
    [selectPrevPageNumber],
    (number: number | null) => {
        return number != null
    }
)

export const selectNextPage = createSelector(
    [selectChapters, selectCurrentChapterIndex, selectCurrentPageNumber], 
    (chapters: Chapter[], currChapterIdx: number, currPageNumber: number) => {
        if (!chapters.length) return null
        const {page} = getNextPage(chapters, currChapterIdx, currPageNumber)
        return page
    }
)

export const selectNextPageNumber = createSelector(
    [selectChapters, selectCurrentChapterIndex, selectCurrentPageNumber], 
    (chapters: Chapter[], currChapterIdx: number, currPageNumber: number) => {
        if (!chapters.length) return null
        const {idx} = getNextPage(chapters, currChapterIdx, currPageNumber)
        return idx
    }
)

export const selectHasNextPage = createSelector(
    [selectNextPageNumber],
    (number: number | null) => {
        return number != null
    }
)

export const selectInitialized = (state: RootState) => state.reader.reader.initialized

export const selectReadingProcent = (state: RootState) => state.reader.reader.currProcent
