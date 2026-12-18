"use client"

import { useEffect, useRef, useState, type ChangeEvent } from "react"
import { Alert, Box, Button, Stack } from "@mui/material"
import EditRoundedIcon from "@mui/icons-material/EditRounded"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import ImageCropperDialog from "@/components/ImageCropperDialog"
import ProfileCover from "../../components/ProfileCover"
import { useAppDispatch } from "@/lib/state/hooks"
import { openSnackbar } from "@/features/global/states/app/slice"

const coverTypes = ["image/jpeg", "image/png", "image/webp"]
const coverButtonSx = {
    width: 40,
    height: 40,
    minWidth: 0,
    p: 0,
    borderRadius: 2 }

export default function ProfileCoverInput({ value, onChange }: {
    value: File | string | null
    onChange: (file: File | null) => void
}) {
    const dispatch = useAppDispatch()
    
    const input = useRef<HTMLInputElement>(null)
    const [preview, setPreview] = useState("")
    const [source, setSource] = useState<File | null>(null)
    const [cropUrl, setCropUrl] = useState("")

    useEffect(() => {
        if (!(value instanceof File)) {
            setPreview(value ?? "")
            return
        }
        const url = URL.createObjectURL(value)
        setPreview(url)

        return () => URL.revokeObjectURL(url)
    }, [value])

    useEffect(() => {
        if (!source) return
        const url = URL.createObjectURL(source)
        const image = new Image()
        let active = true
        image.src = url
        void image.decode().then(() => {
            if (!active) return
            if (image.naturalWidth < 900 || image.naturalHeight < 200) {
                dispatch(openSnackbar({
                    type: "error", 
                    message: "Минимальный размер — 900 × 200 пикселей."
                }))
                setSource(null)
                return
            }
            setCropUrl(url)
        }).catch(() => {
            if (!active) return
            
            dispatch(openSnackbar({
                type: "error", 
                message: "Не удалось открыть изображение."
            }))
            setSource(null)
        })
        return () => {
            active = false
            URL.revokeObjectURL(url)
        }
    }, [source])

    function selectFile(event: ChangeEvent<HTMLInputElement>) {
        const file = event.target.files?.[0]
        event.target.value = ""
        if (!file) return

        setCropUrl("")
        setSource(null)
        if (!coverTypes.includes(file.type) || file.size > 10 * 1024 * 1024) {
            dispatch(openSnackbar({
                type: "error", 
                message: "Выберите JPG, PNG или WebP до 10 МБ."
            }))
            return
        }
        setSource(file)
    }

    return (
        <ProfileCover
            src={preview}
            imageAlt="Обложка"
            sx={{ position: "relative", minHeight: 72 }}
        >
            <input ref={input} hidden type="file" aria-label="Обложка" accept={coverTypes.join(",")} onChange={selectFile} />
            <Stack
                direction="row"
                spacing={0.5}
                sx={{
                    position: "absolute",
                    right: "10px",
                    bottom: "10px"
                }}
            >
                <Button
                    color="primary"
                    variant="contained"
                    aria-label="Редактировать шапку"
                    onClick={() => input.current?.click()}
                    sx={coverButtonSx}
                >
                    <EditRoundedIcon />
                </Button>
                <Button
                    color="inherit"
                    variant="contained"
                    aria-label="Удалить шапку"
                    disabled={!value}
                    onClick={() => { onChange(null) }}
                    sx={coverButtonSx}
                >
                    <CloseRoundedIcon />
                </Button>
            </Stack>
            {cropUrl && (
                <ImageCropperDialog
                    imageSrc={cropUrl}
                    width={1800}
                    height={400}
                    aspectRatio={9 / 2}
                    open
                    onClose={() => {
                        setCropUrl("");
                        setSource(null)
                    }}
                    onCropp={onChange}
                    cropperProps={{
                        style: {
                            width: "100%",
                            height: "min(400px, 55vh)"
                        }
                    }}
                />)}
        </ProfileCover>
    )
}
