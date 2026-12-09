import { Controller, useForm } from "react-hook-form"
import Header from "../../components/ui/Header"
import FormContainer from "../../components/ui/FormContainer"
import Input from "../../components/ui/Input"
import { Alert, Button, IconButton } from "@mui/material"
import { useAppDispatch } from "@/lib/state/hooks"
import { createProfile } from "@/features/auth/states/auth/slice"
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded"
import { AuthProfile } from "@/types/profile"
import { useState, useTransition } from "react"
import PanelContainer from "../../components/PanelContainer"


interface CreateProfileForm {
    name: string
}

export function ProfileCreate({onCreated, onBack}: {
    onCreated: (profile: AuthProfile) => void,
    onBack: () => void
}) {
    const dispatch = useAppDispatch()
    const [isPending, startPending] = useTransition()
    const [error, setError] = useState("")

    const {control, handleSubmit} = useForm<CreateProfileForm>({
        mode: "onChange",
        defaultValues: {
            name: ""
        }
    })

    const onSubmit = (data: CreateProfileForm) => {
        startPending(async () => {
            setError("")
            try {
                const response = await dispatch(createProfile(data)).unwrap()
                onCreated(response.data)
            } catch {
                setError("Не удалось создать профиль. Попробуйте снова.")
            }
        })
    }

    return (
        <PanelContainer>
            <form onSubmit={handleSubmit(onSubmit)} id="create-profile">
                <Header
                    label="Создание профиля"
                    startAdornment={
                        <IconButton aria-label="Назад" disabled={isPending} onClick={onBack}>
                            <ArrowBackRoundedIcon />
                        </IconButton>
                    }
                    />
                <FormContainer>
                    {error && <Alert severity="error">{error}</Alert>}
                    <Controller
                        control={control}
                        name="name"
                        rules={{
                            required: "Введите имя профиля",
                            maxLength: {value: 32, message: "Максимум 32 символа"},
                            validate: value => !!value.trim() || "Введите имя профиля"
                        }}
                        render={({field, fieldState}) => (
                            <Input
                                label="Имя профиля"
                                variant="outlined"
                                fullWidth
                                error={!!fieldState.error}
                                helperText={fieldState.error?.message}
                                {...field}
                            />
                        )}
                    />
                </FormContainer>
                <Button
                    fullWidth
                    variant="contained"
                    type="submit"
                    loading={isPending}
                    form="create-profile"
                    sx={{
                        mt: 4
                    }}
                >
                    Создать
                </Button>
            </form>
        </PanelContainer>
    )
}
