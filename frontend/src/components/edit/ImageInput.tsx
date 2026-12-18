import { Alert, Box, Button, CSSProperties, Paper, Typography } from "@mui/material"
import EditLabel from "./Label"
import EditCaption from "./Caption"
import { ChangeEvent, useEffect, useState } from "react"
import UploadFileIcon from '@mui/icons-material/UploadFile';
import ImageCropperDialog from "../ImageCropperDialog"
import { ReactCropperProps } from "react-cropper";

export default function EditImageInput({
    label,
    caption,
    subCaption,
    onChange,
    value,
    cropperDisabled,
    width,
    height,
    aspectRatio,
    cropperProps,
    imageStyles,
    maxFileSize,
}: {
    label: string,
    caption: string,
    subCaption?: string,
    value: File | null | string,
    onChange?: (value: File | null) => void,
    cropperDisabled?: boolean,
    width?: number,
    height?: number,
    aspectRatio?: number,
    maxFileSize?: number,
    cropperProps?: ReactCropperProps,
    imageStyles?: CSSProperties
}) {
    const defaultMaxSize = 10 * 1048 * 1048

    const [innerValue, setInnerValue] = useState<string | null>(null)

    const [cropperURL, setCropperURL] = useState("")

    const [error, setError] = useState("")
    const handleInputFile = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0]
        event.target.value = ""
        if (!file) return
        setError("")
        if (file.size > (maxFileSize ?? defaultMaxSize)) {
            setError("Размер файла превышает допустимый.")
            return
        }
        if (cropperDisabled) {
            onChange?.(file)
            return
        }
        setCropperURL(URL.createObjectURL(file))
    }

    useEffect(() => () => { if (cropperURL) URL.revokeObjectURL(cropperURL) }, [cropperURL])

    useEffect(() => {
        if (value instanceof File) {
            const url = URL.createObjectURL(value)
            setInnerValue(url)
            return () => URL.revokeObjectURL(url)
        }
        setInnerValue(value || null)
    }, [value])

    return (
        <Box>
            {label && (
                <EditLabel>{label}</EditLabel>
            )}
            {caption && (
                <EditCaption>{caption}</EditCaption>
            )}
            <Box
                sx={{
                    mt: "10px",
                    display: "flex",
                    columnGap: "20px",
                }}
            >
                {innerValue == null ?
                    <Paper
                        sx={{
                            borderRadius: 1,
                            border: "2px dashed",
                            borderColor: "divider",
                            display: "flex",
                            flexDirection: "column",
                            alignItems: "center",
                            justifyContent: "center",
                            boxShadow: "none",
                            ...imageStyles
                        }}
                    >
                        <UploadFileIcon/>
                        <Typography
                            sx={{
                                mt: 1
                            }}
                        >
                            Файл не выбран
                        </Typography>
                    </Paper>
                    :
                    <img
                        src={innerValue}
                        alt={label}
                        style={{
                            borderRadius: "6px",
                            ...imageStyles
                        }}
                    />
                }
                <Box
                    sx={{
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "center"
                    }}
                >
                    {subCaption && (
                        <EditCaption
                            sx={{
                                py: "20px",
                                maxWidth: "300px"
                            }}
                        >
                            {subCaption}
                        </EditCaption>
                    )}
                    <Box>
                        <label>
                            <Button
                                variant="contained"
                                component="span"
                            >
                                Изменить
                            </Button>
                            <input
                                aria-label={label}
                                type="file"
                                accept=".jpeg, .jpg, .png, .gif, .webp"
                                onChange={handleInputFile}
                                hidden
                            />
                        </label>
                        <ImageCropperDialog
                            imageSrc={cropperURL}
                            width={width}
                            height={height}
                            aspectRatio={aspectRatio}
                            open={!!cropperURL}
                            onClose={() => setCropperURL("")}
                            onCropp={onChange}
                            cropperProps={cropperProps}
                        />
                        <Button
                            variant="contained"
                            color="inherit"
                            sx={{ml: "5px"}}
                            disabled={!value}
                            aria-label={`Удалить — ${label}`}
                            onClick={() => { setError(""); onChange?.(null) }}
                        >
                            Удалить
                        </Button>
                    </Box>
                </Box>
            </Box>
            {error && <Alert severity="error" sx={{ mt: 1 }}>{error}</Alert>}
        </Box>
    )
}
