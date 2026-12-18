"use client"

import { Alert, Avatar, Box, Button, type Theme } from "@mui/material"
import type { SystemStyleObject } from "@mui/system"
import { useEffect, useRef, useState, type ChangeEvent } from "react"
import AvatarCropper from "@/components/AvatarCropper"

export default function ProfileAvatarInput({
    value,
    maxFileSize,
    avatarSx,
    accept = ".jpeg, .jpg, .png, .gif",
    onChange,
}: {
    value: File | string | null
    maxFileSize?: number
    avatarSx?: SystemStyleObject<Theme>
    accept?: string
    onChange: (file: File | null) => void
}) {
    const input = useRef<HTMLInputElement>(null)
    const [avatarSrc, setAvatarSrc] = useState<string | null>(null)
    const [uncroppedSrc, setUncroppedSrc] = useState("")
    const [error, setError] = useState("")

    function handleInputFile(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0]
        event.target.value = ""
        if (!file) return

        setError("")
        if (maxFileSize && file.size > maxFileSize) {
            setError(`Размер файла не должен превышать ${maxFileSize / 1024 / 1024} МБ.`)
            return
        }

        const types = accept.split(",").map(type => type.trim())
        if (!types.some(type => type === file.type || (type.startsWith(".") && file.name.toLowerCase().endsWith(type)))) {
            setError("Выберите изображение в поддерживаемом формате.")
            return
        }

        setUncroppedSrc(URL.createObjectURL(file))
    }

    useEffect(() => {
        if (!uncroppedSrc) return
        return () => URL.revokeObjectURL(uncroppedSrc)
    }, [uncroppedSrc])

    useEffect(() => {
        if (!(value instanceof File)) {
            setAvatarSrc(value)
            return
        }

        const url = URL.createObjectURL(value)
        setAvatarSrc(url)
        return () => URL.revokeObjectURL(url)
    }, [value])

    return (
        <Box>
            <Box sx={{ display: "flex", gap: 2, alignItems: "flex-start", px: { xs: 2, md: 3 } }}>
                <Avatar
                    src={avatarSrc || undefined}
                    alt="Аватар"
                    sx={{
                        width: { xs: 72, md: 96, lg: 128 },
                        height: { xs: 72, md: 96, lg: 128 },
                        flexShrink: 0,
                        ...avatarSx,
                    }}
                />
                <Box sx={{ py: 2, display: "flex", flexWrap: "wrap", gap: 1, alignSelf: "flex-end" }}>
                    <Button variant="contained" onClick={() => input.current?.click()}>
                        Изменить
                    </Button>
                    <Button
                        variant="contained"
                        color="inherit"
                        disabled={!value}
                        onClick={() => {
                            setError("")
                            onChange(null)
                        }}
                    >
                        Удалить
                    </Button>
                </Box>
            </Box>
            <input ref={input} aria-label="Аватар" type="file" accept={accept} onChange={handleInputFile} hidden />
            <AvatarCropper
                src={uncroppedSrc}
                width={160}
                height={160}
                open={!!uncroppedSrc}
                onClose={() => setUncroppedSrc("")}
                onCrop={onChange}
                aspectRatio={1}
            />
        </Box>
    )
}
