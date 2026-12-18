"use client"

import EditInput from "@/components/edit/Input";
import { TextFieldProps } from "@mui/material";


export default function ProfileNameInput({...props}: TextFieldProps) {
    return (
        <EditInput
            label={"Название профиля"}
            caption={"Отображается рядом с аватаром."}
            inputProps={{
                slotProps: { htmlInput: { "aria-label": "Название профиля" } },
                sx: {
                    mt: "10px"
                },
                ...props
            }}
        />
    )
}
