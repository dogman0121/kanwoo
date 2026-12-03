import { useEffect, useRef, useState } from "react"
import type { EditFile, UploadStatus } from "@/components/edit/MultipleFilesInput"
import type { FileUploadUrl } from "@/lib/file-uploads"
import { fetchFileUploadUrls } from "@/lib/file-uploads/requestFileUploadUrls.thunk"
import { useAppDispatch } from "@/lib/state/hooks"

export type ChapterUploadStatus = UploadStatus & {dimensions?: {width: number, height: number}}

const MAX_PARALLEL_UPLOADS = 3
const MAX_FILE_SIZE = 20 * 1024 * 1024
const ALLOWED_FILE_TYPES = new Set(["image/jpeg", "image/png"])

function sendToStorage(
    upload: FileUploadUrl,
    file: File,
    signal: AbortSignal,
    onProgress: (progress: number) => void,
) {
    return new Promise<void>((resolve, reject) => {
        signal.throwIfAborted()
        const xhr = new XMLHttpRequest()
        xhr.open("PUT", upload.presigned_url)
        xhr.setRequestHeader("Content-Type", file.type)
        xhr.setRequestHeader("If-None-Match", "*")
        xhr.timeout = 120_000
        const abort = () => xhr.abort()
        signal.addEventListener("abort", abort, {once: true})
        xhr.onloadend = () => signal.removeEventListener("abort", abort)
        xhr.onload = () => {
            // A retry can find the object already stored under this UUID.
            if ((xhr.status >= 200 && xhr.status < 300) || xhr.status === 412) resolve()
            else reject(new Error("Object storage rejected the upload"))
        }
        xhr.onerror = xhr.ontimeout = xhr.onabort = () => reject(new Error("Upload interrupted"))
        xhr.upload.onprogress = event => {
            if (event.lengthComputable) {
                onProgress(Math.min(99, Math.floor(event.loaded / event.total * 100)))
            }
        }

        xhr.send(file)
    })
}

async function readDimensions(file: File) {
    if (!file.size || file.size > MAX_FILE_SIZE) throw new Error("Invalid file size")
    if (!ALLOWED_FILE_TYPES.has(file.type) || !file.name || [...file.name].length > 255) {
        throw new Error("Invalid file metadata")
    }
    const bitmap = await createImageBitmap(file)
    const dimensions = {width: bitmap.width, height: bitmap.height}
    bitmap.close()
    return dimensions
}

const EMPTY_PAGES: EditFile[] = []

export function useChapterUploads(pages = EMPTY_PAGES) {
    const dispatch = useAppDispatch()
    const [statuses, setStatuses] = useState<Record<string, ChapterUploadStatus>>({})
    const active = useRef(new Map<string, AbortController>())
    const previews = useRef(new Map<string, string>())

    useEffect(() => {
        const controllers = active.current
        const links = previews.current
        return () => {
            controllers.forEach(controller => controller.abort())
            controllers.clear()
            links.forEach(link => URL.revokeObjectURL(link))
            links.clear()
        }
    }, [])

    useEffect(() => {
        const present = new Set(pages.filter(page => page.file).map(page => page.uuid))
        const removed: string[] = []
        for (const [uuid, link] of previews.current) {
            if (present.has(uuid)) continue
            active.current.get(uuid)?.abort()
            active.current.delete(uuid)
            previews.current.delete(uuid)
            URL.revokeObjectURL(link)
            removed.push(uuid)
        }
        if (removed.length) {
            setStatuses(current => {
                const next = {...current}
                for (const uuid of removed) delete next[uuid]
                return next
            })
        }

        const batch: {
            uuid: string,
            file: File,
            controller: AbortController,
            dimensions: ReturnType<typeof readDimensions>,
        }[] = []
        for (const {uuid, file, previewLink} of pages) {
            if (!file) continue
            previews.current.set(uuid, previewLink)
            if (active.current.size >= MAX_PARALLEL_UPLOADS || active.current.has(uuid)) continue
            const state = statuses[uuid]?.state
            if (state === "ready" || state === "error") continue

            const controller = new AbortController()
            active.current.set(uuid, controller)
            batch.push({uuid, file, controller, dimensions: readDimensions(file)})
        }
        if (!batch.length) return

        const batchController = new AbortController()
        const pending = new Set(batch.map(page => page.controller))
        const abortSigning = () => {
            if ([...pending].every(controller => controller.signal.aborted)) batchController.abort()
        }
        for (const {controller} of batch) {
            controller.signal.addEventListener("abort", abortSigning, {once: true})
        }

        const signedUrls = Promise.allSettled(batch.map(page => page.dimensions)).then(results => {
            const files = batch.flatMap(({uuid, file, controller}, index) => {
                if (results[index].status === "rejected" || controller.signal.aborted) return []
                return [{
                    uuid,
                    file_type: "chapter_page",
                    mimetype: file.type,
                    name: file.name,
                    file_size: file.size,
                }]
            })
            return files.length
                ? dispatch(fetchFileUploadUrls(files, {signal: batchController.signal})).unwrap()
                : []
        })

        for (const {uuid, file, controller, dimensions} of batch) {
            const {signal} = controller
            const setStatus = (status: ChapterUploadStatus) => {
                if (!signal.aborted) setStatuses(current => ({...current, [uuid]: status}))
            }

            const uploadPage = async () => {
                let status: ChapterUploadStatus = {state: "error"}
                try {
                    setStatus({state: "uploading", progress: 0})
                    const [links, size] = await Promise.all([signedUrls, dimensions])
                    signal.throwIfAborted()
                    const upload = links.find(link => link.uuid === uuid)
                    if (!upload) throw new Error("Missing signed chapter upload")

                    await sendToStorage(upload, file, signal, progress => {
                        setStatus({state: "uploading", progress})
                    })
                    status = {state: "ready", dimensions: size}
                } catch {
                    // A failed page can be retried with the same UUID.
                } finally {
                    controller.signal.removeEventListener("abort", abortSigning)
                    pending.delete(controller)
                    abortSigning()
                    if (active.current.get(uuid) === controller) active.current.delete(uuid)
                    setStatus(status)
                }
            }

            void uploadPage()
        }
    }, [dispatch, pages, statuses])

    const pageStatuses: Record<string, ChapterUploadStatus> = {}
    for (const page of pages) {
        if (!page.file) pageStatuses[page.uuid] = {state: "idle"}
        else if (statuses[page.uuid]) pageStatuses[page.uuid] = statuses[page.uuid]
    }

    return {
        statuses: pageStatuses,
        retry: (uuid: string) => {
            setStatuses(current => current[uuid]?.state === "error"
                ? {...current, [uuid]: {state: "queued"}}
                : current)
        },
        ready: pages.length > 0 && pages.every(page => {
            const state = pageStatuses[page.uuid]?.state
            return state === "idle" || state === "ready"
        }),
    }
}
