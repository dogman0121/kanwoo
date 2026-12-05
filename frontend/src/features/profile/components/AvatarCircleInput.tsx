import { Avatar } from "@mui/material"
import { useEffect, useState } from "react"
import useAvatarInput from "../hooks/use-avatar-input"
import AvatarCropper from "@/components/AvatarCropper";

export default function AvatarCircleInput({
    value,
    onChange
}: {
    value: File | string | null,
    onChange: (value: File) => void
}) {

    const [avatarSrc, setAvatarSrc] = useState("")

    const {file, cropperProps, inputProps, labelProps} = useAvatarInput();

    useEffect(() => {
        if (value instanceof File) {
            const url = URL.createObjectURL(value)
            setAvatarSrc(url)
            return () => URL.revokeObjectURL(url)
        }
        setAvatarSrc(value || "")
    }, [value])

    useEffect(() => {
        if (file) onChange(file)
    }, [file, onChange])

    return (
        <>
            <Avatar 
                src={avatarSrc}
                {...labelProps}
                sx={{
                    width: "120px",
                    height: "120px"
                }}
            />
            <input 
                {...inputProps}
            />
            <AvatarCropper 
                {...cropperProps}
            />
        </>
    )
}
