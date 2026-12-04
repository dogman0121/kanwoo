import { ReaderMode } from "@/features/types/reader-mode"
import { readerClientAPI } from "../api/client.api"

enum ReadingStatus {
    STARTED = "started",
    FINISHED = "finished"
};

type ReadingState = {
    readingStatus: ReadingStatus
}

export interface ReadingSessionControllerProps {

}


class ReadingSessionController {
    chaptersReadingStates: Map<number, ReadingState> = new Map()
    mode: ReaderMode = ReaderMode.ANONYMUS

    sessionID: number = -1

    private pendingProgress: Array<{
        chapterID: number
        pageNumber: number
        procent: number
        isFinished: boolean
    }> = []
    private saveTimer: ReturnType<typeof setTimeout> | null = null
    private saveQueue: Promise<void> = Promise.resolve()

    constructor(props: ReadingSessionControllerProps) {

    }

    async _fetchProgress(chapterID: number) {
        if (this.mode == ReaderMode.AUTHORIZED) {
            try {
                const response = await readerClientAPI.getChapterProgress(chapterID);

                return {
                    data: response.data,
                    context: response.context,
                };
            }  catch (e) {
                console.log(e)
            }
        }

        return null
    }

    _getChapterReadingStateProtected(chapterID: number) {
        const readingState = this.chaptersReadingStates.get(chapterID)
        
        if (!readingState)
            throw Error("Failed to get chapter reading state.")

        return readingState
    }

    async _initSession(translationID: number) {
        const {data: {id}} = await readerClientAPI.getReadingSession(translationID)

        this.sessionID = id
    }
    
    async initialize({
        mode,
        chapterID,
        translationID
    }: {
        mode: ReaderMode,
        chapterID: number,
        translationID: number
    }) {
        this.mode = mode

        const progress = await this._fetchProgress(chapterID)

        this._initSession(translationID)

        return progress
    }

    async setProgress(chapterID: number, pageNumber: number, procent: number, isFinished: boolean = false) {
        if (this.sessionID == -1) {
            return
        }

        const readingState = this.chaptersReadingStates.get(chapterID)
        if (readingState && readingState.readingStatus == ReadingStatus.FINISHED) {
            return
        }

        this._saveProgress(chapterID, pageNumber, procent, isFinished)
    }

    async _saveProgress(chapterID: number, pageNumber: number, procent: number, isFinished: boolean) {
        if (this.mode == ReaderMode.AUTHORIZED) {
            this._sendSaveRequest(chapterID, pageNumber, procent, isFinished)

            if (isFinished) {
                this.chaptersReadingStates.set(chapterID, {readingStatus: ReadingStatus.FINISHED})
            } else {
                this.chaptersReadingStates.set(chapterID, {readingStatus: ReadingStatus.STARTED})
            }
        }
    }

    _sendSaveRequest(chapterID: number, pageNumber: number, procent: number, isFinished: boolean) {
        const progress = { chapterID, pageNumber, procent, isFinished }
        const lastIndex = this.pendingProgress.length - 1
        if (this.pendingProgress[lastIndex]?.chapterID === chapterID) {
            this.pendingProgress[lastIndex] = progress
        } else {
            this.pendingProgress.push(progress)
        }

        if (this.saveTimer !== null) return

        this.saveTimer = setTimeout(() => {
            const batch = this.pendingProgress
            this.pendingProgress = []
            this.saveTimer = null

            // The server updates the bookmark on every save. Preserve reading order.
            this.saveQueue = this.saveQueue.then(async () => {
                for (const entry of batch) {
                    try {
                        await readerClientAPI.updateSession(
                            this.sessionID, entry.chapterID, entry.pageNumber, entry.procent, entry.isFinished
                        )
                    } catch {
                        if (entry.isFinished) this.chaptersReadingStates.delete(entry.chapterID)
                    }
                }
            })
        }, 2000)
    }
}

export default ReadingSessionController