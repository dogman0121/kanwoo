"use client"

import { CircularProgress, InputAdornment, TextFieldProps } from "@mui/material";
import ErrorRoundedIcon from '@mui/icons-material/ErrorRounded';
import CheckCircleRoundedIcon from '@mui/icons-material/CheckCircleRounded';
import EditInput from "@/components/edit/Input";

export default function ProfileSlugInput({value, defaultValue, slugChecking, error, helperText, ...props}: TextFieldProps & {slugChecking: boolean}) {
    return (
        <EditInput
            label={"Тег профиля"}
            caption={`
                Уникальная последовательность из цифр и латинских букв.
                Является уникальным идентификатором.
            `}
            inputProps={{
                error: value != defaultValue && error,
                helperText: value != defaultValue && helperText,
                value: value,
                sx: {
                    mt: "10px"
                },
                slotProps: {
                    htmlInput: { "aria-label": "Тег профиля" },
                    input: {
                        endAdornment:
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
                    }
                },
                ...props
            }}
        />
    )
}
