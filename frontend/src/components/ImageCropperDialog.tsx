import { Button, Dialog, DialogActions, DialogContent, DialogTitle, type DialogProps } from "@mui/material";
import { useRef } from "react";
import { Cropper, ReactCropperElement, ReactCropperProps } from "react-cropper";
import { v4 as uuid } from "uuid";
import "cropperjs/dist/cropper.css";

export default function ImageCropperDialog({
    imageSrc,
    open,
    onCropp,
    onClose,
    width,
    height,
    aspectRatio,
    cropperProps,
    title = "Обработка изображения",
    cancelLabel = "Отмена",
    maxWidth = "md",
}: {
    imageSrc: string,
    open: boolean,
    width?: number,
    height?: number,
    aspectRatio?: number,
    onCropp?: (file: File) => void,
    onClose: () => void,
    cropperProps?: ReactCropperProps,
    title?: string,
    cancelLabel?: string,
    maxWidth?: DialogProps["maxWidth"]
}) {
    const cropperRef = useRef<ReactCropperElement>(null)

    const handleCrop = () => {
        const cropper = cropperRef.current?.cropper;

        if (!cropper)
            return;
        
        const canvas = cropper.getCroppedCanvas({
            width: width, 
            height: height,
            imageSmoothingEnabled: true,
            imageSmoothingQuality: 'high'
        });
        if (!canvas) return;

        canvas.toBlob((blob) => {
            if (!blob)
                return;

            const file = new File([blob], `${uuid()}.jpg`, {
                type: 'image/jpeg'
            });

            onCropp?.(file);
        }, 'image/jpeg', 0.95);

        onClose()
    }

    return (
        <Dialog
            open={open}
            onClose={onClose}
            fullWidth
            maxWidth={maxWidth}
            slotProps={{
                paper: {
                    sx: { m: "16px", width: "calc(100% - 32px)", maxHeight: "calc(100dvh - 32px)" },
                },
            }}
        >
            <DialogTitle>{title}</DialogTitle>
            <DialogContent
                sx={{
                    px: { xs: 2, sm: "24px" },
                    overflowX: "hidden",
                }}
            >
                <Cropper 
                    ref={cropperRef}
                    src={imageSrc}
                    cropBoxResizable={false}
                    cropBoxMovable={false}
                    viewMode={1}
                    dragMode="move"
                    aspectRatio={aspectRatio}
                    {...cropperProps}
                    minContainerWidth={0}
                    minContainerHeight={0}
                    style={{
                        height: "400px",
                        ...cropperProps?.style,
                        width: "100%",
                        maxHeight: "max(48px, calc(100dvh - 180px))",
                    }}
                />
            </DialogContent>
            <DialogActions>
                <Button
                    variant="outlined"
                    onClick={() => onClose()}
                >
                    {cancelLabel}
                </Button>
                <Button
                    variant="contained"
                    onClick={() => handleCrop()}
                >
                    Сохранить
                </Button>
            </DialogActions>
        </Dialog>
    )
}
