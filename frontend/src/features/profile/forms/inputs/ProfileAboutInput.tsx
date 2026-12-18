import EditInput from "@/components/edit/Input";
import { InputAdornment, TextFieldProps, Typography } from "@mui/material";

export default function ProfileAboutInput({value, maxLength, ...props}: TextFieldProps & { maxLength?: number }) {
    return (
        <EditInput
            label={"Описание"}
            caption={"Помогает читателям узнать о профиле побольше. Лучше не прикреплять контактную информацию."}
            inputProps={{
                placeholder: "Введите описание",
                value: value,
                minRows: 5,
                multiline: true,
                sx: {
                    "& .MuiOutlinedInput-root": {
                        flexDirection: 'column',
                        p: '10px 14px 5px'
                    }
                },
                slotProps: {
                    htmlInput: { "aria-label": "Описание", maxLength },
                    input: {
                        endAdornment:
                            <InputAdornment position="end"
                                sx={{
                                    alignSelf: "end"
                                }}
                            >
                                <Typography
                                    variant="caption"
                                >
                                    {(value as string).length}/{maxLength ?? 1000}
                                </Typography>
                            </InputAdornment>
                    }
                },
                ...props
            }}
        />
    )
}
