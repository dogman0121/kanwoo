import { useCallback, useEffect, useRef, useState } from "react"
import type { EditFile, UploadStatus } from "@/components/edit/MultipleFilesInput"
import type { FileUploadUrl } from "@/lib/file-uploads"
import { fetchFileUploadUrls } from "@/lib/file-uploads/requestFileUploadUrls.thunk"
import { useAppDispatch } from "@/lib/state/hooks"
import { buildUploadMetadata, readDimensions, selectUploadPages, uploadToStorage } from "./chapterUploads"

export type ChapterUploadStatus = UploadStatus & {dimensions?: {width: number, height: number}}

type PageUpload = {
    uuid: string,
    file: File,
    controller: AbortController,
    state: "uploading" | "ready" | "error",
    dimensions?: {width: number, height: number},
}

const MAX_PARALLEL_UPLOADS = 3
const EMPTY_PAGES: EditFile[] = []

export function useChapterUploads(pages = EMPTY_PAGES) {
    const dispatch = useAppDispatch()
    const [statuses, setStatuses] = useState<Record<string, ChapterUploadStatus>>({})
    // Keep completed uploads too: a render must never start the same UUID again.
    const uploads = useRef(new Map<string, PageUpload>())
    const previews = useRef(new Map<string, string>())

    const updatePageUploadStatus = useCallback(
        (
            upload: PageUpload,
            status: ChapterUploadStatus & {state: PageUpload["state"]}
        ) => {
            if (upload.controller.signal.aborted || 
                uploads.current.get(upload.uuid) !== upload
            ) return
            if (upload.state !== "uploading") return

            upload.state = status.state
            setStatuses(current => ({...current, [upload.uuid]: status}))
        }, []
    )

    const uploadPage = useCallback(async (upload: PageUpload, links: FileUploadUrl[]) => {
        const {uuid, file, controller} = upload
        try {
            controller.signal.throwIfAborted()

            // Поиск presigned_url для загрузки страницы по uuid
            const link = links.find(link => link.uuid === uuid)
            if (!link)
                throw new Error("Missing signed chapter upload")

            await uploadToStorage(link, file, controller.signal, progress => {
                updatePageUploadStatus(upload, {state: "uploading", progress})
            })
            updatePageUploadStatus(upload, {state: "ready", dimensions: upload.dimensions})
        } catch {
            updatePageUploadStatus(upload, {state: "error"})
        }
    }, [updatePageUploadStatus])

    const preparePage = useCallback(async (upload: PageUpload) => {
        if (upload.controller.signal.aborted) return null
        updatePageUploadStatus(upload, {state: "uploading", progress: 0})

        try {
            upload.dimensions = await readDimensions(upload.file)
            return upload.controller.signal.aborted ? null : upload
        } catch {
            updatePageUploadStatus(upload, {state: "error"})
            return null
        }
    }, [updatePageUploadStatus])

    const requestUploadUrls = useCallback(async (pages: PageUpload[]) => {
        // Отменяем общий запрос, только если удалены все страницы из него.
        const controller = new AbortController()
        function cancelIfAllPagesRemoved() {
            if (pages.every(page => page.controller.signal.aborted)) controller.abort()
        }
        for (const page of pages) {
            page.controller.signal.addEventListener("abort", cancelIfAllPagesRemoved, {once: true})
        }
        cancelIfAllPagesRemoved()

        try {
            return await dispatch(fetchFileUploadUrls(
                buildUploadMetadata(pages), {signal: controller.signal},
            )).unwrap()
        } catch {
            for (const page of pages) updatePageUploadStatus(page, {state: "error"})
            return null
        } finally {
            for (const page of pages) {
                page.controller.signal.removeEventListener("abort", cancelIfAllPagesRemoved)
            }
        }
    }, [dispatch, updatePageUploadStatus])

    const uploadPages = useCallback(async (batch: PageUpload[]) => {
        const preparedPages = await Promise.all(batch.map(preparePage))
        const validPages = preparedPages.filter(page => page !== null)
        if (!validPages.length) return

        const links = await requestUploadUrls(validPages)
        if (!links) return

        for (const page of validPages) void uploadPage(page, links)
    }, [preparePage, requestUploadUrls, uploadPage])

    useEffect(() => {
        const runningUploads = uploads.current
        const previewLinks = previews.current
        return () => {
            runningUploads.forEach(upload => upload.controller.abort())
            runningUploads.clear()
            previewLinks.forEach(link => URL.revokeObjectURL(link))
            previewLinks.clear()
        }
    }, [])

    // Сравнивает текущий рабор страниц и предыдущий. Очищаем следы удаленных страниц
    useEffect(() => {
        const present = new Set(pages.filter(page => page.file).map(page => page.uuid))
        const removed: string[] = []
        for (const [uuid, link] of previews.current) {
            if (present.has(uuid)) continue
            uploads.current.get(uuid)?.controller.abort()
            uploads.current.delete(uuid)
            URL.revokeObjectURL(link)
            previews.current.delete(uuid)
            removed.push(uuid)
        }
        if (removed.length) {
            setStatuses(current => {
                const next = {...current}
                for (const uuid of removed)
                    delete next[uuid]
                return next
            })
        }
        for (const page of pages) {
            if (page.file)
                previews.current.set(page.uuid, page.previewLink)
        }
    }, [pages])

    useEffect(() => {
        const runningCount = [...uploads.current.values()].filter(
            upload => upload.state === "uploading"
        ).length

        const pendingPages = selectUploadPages(
            pages, new Set(uploads.current.keys()), MAX_PARALLEL_UPLOADS - runningCount,
        )
        if (!pendingPages.length) return

        const batch = pendingPages.map(({uuid, file}): PageUpload => {
            const upload: PageUpload = {
                uuid,
                file,
                controller: new AbortController(),
                state: "uploading",
            }
            uploads.current.set(uuid, upload)
            return upload
        })

        // Загружаем страницы по пачкам
        uploadPages(batch)

    }, [pages, statuses, uploadPages])

    function retry(uuid: string) {
        if (uploads.current.get(uuid)?.state !== "error")
            return

        uploads.current.delete(uuid)
        setStatuses(current => ({...current, [uuid]: {state: "queued"}}))
    }

    const pageStatuses: Record<string, ChapterUploadStatus> = {}
    for (const page of pages) {
        if (!page.file) pageStatuses[page.uuid] = {state: "idle"}
        else if (statuses[page.uuid]) pageStatuses[page.uuid] = statuses[page.uuid]
    }

    return {
        statuses: pageStatuses,
        retry,
        ready: pages.length > 0 && pages.every(page => {
            const state = pageStatuses[page.uuid]?.state
            return state === "idle" || state === "ready"
        }),
    }
}
