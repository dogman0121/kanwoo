"use client"
import ImageCropperDialog from "./ImageCropperDialog";

interface AvatarCropperProps {
    src: string,
    width: number,
    height: number,
    aspectRatio: number,
    open: boolean,
    onClose: () => void,
    onCrop: (file: File) => void
}

export default function AvatarCropper({
    src, 
    open, 
    onClose, 
    width,
    aspectRatio, 
    height, 
    onCrop
}: AvatarCropperProps) {
    return (
        <ImageCropperDialog
            imageSrc={src}
            open={open}
            onClose={onClose}
            onCropp={onCrop}
            width={width}
            height={height}
            aspectRatio={aspectRatio}
            title="Добавление изображения"
            cancelLabel="Отменить"
            maxWidth="sm"
        />
    )
}
