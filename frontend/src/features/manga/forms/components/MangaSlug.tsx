"use client"

import EditInput from "@/components/edit/Input";
import { CircularProgress, InputAdornment, TextFieldProps } from "@mui/material";
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import { clientFetch } from "@/lib/fetch/client-fetch.util";


export async function validateSlug(slug: string) {
    const response = await clientFetch.get<{available: boolean}>(`/manga/check_slug?slug=${slug}`)

    return response.data.available;
}

type MangaSlugProps = TextFieldProps & {
    slugChecking?: boolean
    showAvailability?: boolean
}

export default function MangaSlug({
    value,
    slugChecking = false,
    showAvailability = true,
    defaultValue,
    error,
    ...props
}: MangaSlugProps) {
    const caption = props.required === false
        ? "Тег используется в URL. Если оставить поле пустым, тег будет создан из названия."
        : "Тег используется в URL. Используйте латинские буквы, цифры, дефис или подчёркивание."
    return (
        <EditInput 
            label="Тег манги"
            caption={caption}
            inputProps={{
                value: value,
                error: error,
                placeholder: 'Введите тег',
                slotProps: {
                    input: {
                        endAdornment: showAvailability && (
                            <InputAdornment position="end">
                                {(slugChecking) && (
                                    <CircularProgress
                                        size={"20px"}
                                    />
                                ) }
                                {(!slugChecking && value != "" && value != defaultValue && !error) && (
                                    <CheckCircleRoundedIcon color="success"/>
                                )}
                                {(!slugChecking && value != "" && value != defaultValue && error) && (
                                    <ErrorRoundedIcon color="error"/>
                                )}
                            </InputAdornment>
                        )
                        
                    }
                },
                ...props
            }}
        />
    )
}
