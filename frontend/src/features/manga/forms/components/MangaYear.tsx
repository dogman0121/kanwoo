"use client"

import EditInput from "@/components/edit/Input";
import type { TextFieldProps } from "@mui/material";

type MangaYearProps = Omit<TextFieldProps, "value" | "type" | "onChange"> & {
    value: number | ""
    onChange?: (value: number | "") => void
}

export default function MangaYear({ value, onChange, ...props }: MangaYearProps) {
    return (
        <EditInput
            label="Год выпуска"
            inputProps={{
                ...props,
                type: "number",
                value,
                onChange: event => {
                    if (event.target.value === "") onChange?.("")
                    else onChange?.(Number(event.target.value))
                },
            }}
        />
    )
}
