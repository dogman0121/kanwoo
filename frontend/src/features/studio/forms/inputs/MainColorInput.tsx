"use client"

import CloseIcon from "@mui/icons-material/Close"
import { Box, IconButton, InputAdornment, Tooltip } from "@mui/material"
import { MuiColorInput } from "mui-color-input"

type MainColorInputProps = {
    value: string,
    onChange: (value: string) => void,
    onBlur?: () => void,
    inputRef?: React.Ref<HTMLInputElement>,
    name?: string,
    error?: boolean,
    helperText?: string,
}

export default function MainColorInput({value, onChange, helperText, ...props}: MainColorInputProps) {
    return (
        <Box sx={{display: "flex", flexDirection: "column", gap: 2, maxWidth: 400}}>
            <MuiColorInput
                {...props}
                label="Основной цвет"
                format="rgb"
                isAlphaHidden
                value={value}
                onChange={(color, colors) => onChange(color ? colors.hex.toUpperCase() : "")}
                helperText={helperText || "Необязательно. Выберите цвет или введите RGB / HEX."}
                fullWidth
                slotProps={{
                    input: {
                        endAdornment: (
                            <InputAdornment position="end">
                                <Tooltip title="Очистить цвет">
                                    <span>
                                        <IconButton
                                            type="button"
                                            size="small"
                                            aria-label="Очистить цвет"
                                            disabled={!value}
                                            onClick={() => onChange("")}
                                        >
                                            <CloseIcon fontSize="small" />
                                        </IconButton>
                                    </span>
                                </Tooltip>
                            </InputAdornment>
                        ),
                    },
                }}
                sx={{
                    "& .MuiOutlinedInput-root": {px: "14px"},
                    "& .MuiOutlinedInput-input": {
                        py: 3, 
                        pl: 2
                    },
                    "& .MuiFormHelperText-root": {mt: 2},
                }}
                PopoverProps={{slotProps: {paper: {sx: {p: 2}}}}}
            />
        </Box>
    )
}
