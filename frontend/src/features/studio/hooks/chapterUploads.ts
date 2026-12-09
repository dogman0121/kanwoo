import type { EditFile } from "@/components/edit/MultipleFilesInput"
import type { FileUploadMetadata, FileUploadUrl } from "@/lib/file-uploads"

export function selectUploadPages(pages: EditFile[], started: Set<string>, availableSlots: number) {
    const selected: (EditFile & {file: File})[] = []
    const seen = new Set(started)
    for (const page of pages) {
        if (selected.length >= availableSlots) break
        if (!page.file || seen.has(page.uuid)) continue
        seen.add(page.uuid)
        selected.push({...page, file: page.file})
    }
    return selected
}

export function buildUploadMetadata(pages: {uuid: string, file: File}[]): FileUploadMetadata[] {
    return pages.map(({uuid, file}) => ({
        uuid,
        file_type: "chapter_page",
        mimetype: file.type,
        name: file.name,
        file_size: file.size,
    }))
}

const MAX_FILE_SIZE = 20 * 1024 * 1024
const ALLOWED_FILE_TYPES = new Set(["image/jpeg", "image/png"])

export function uploadToStorage(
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

export async function readDimensions(file: File) {
    if (!file.size || file.size > MAX_FILE_SIZE) throw new Error("Invalid file size")
    if (!ALLOWED_FILE_TYPES.has(file.type) || !file.name || [...file.name].length > 255) {
        throw new Error("Invalid file metadata")
    }
    const bitmap = await createImageBitmap(file)
    const dimensions = {width: bitmap.width, height: bitmap.height}
    bitmap.close()
    return dimensions
}

