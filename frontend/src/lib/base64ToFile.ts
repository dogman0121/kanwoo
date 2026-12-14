export default function base64ToFile(base64: string, filename: string, type: string): File {
    const decoded = atob(base64)
    const bytes = new Uint8Array(decoded.length)

    for (let index = 0; index < decoded.length; index++) {
        bytes[index] = decoded.charCodeAt(index)
    }

    return new File([bytes], filename, { type })
}
