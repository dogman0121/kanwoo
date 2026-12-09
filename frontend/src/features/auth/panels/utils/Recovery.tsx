"use client"

import { useState, useTransition } from "react";
import { Button, IconButton } from "@mui/material";
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded";
import AuthError from "../../components/ui/Error";
import TextButton from "../../components/ui/TextButton";
import { Controller, useForm } from "react-hook-form";
import Message from "../../components/ui/Message";
import Header from "../../components/ui/Header";
import FormContainer from "../../components/ui/FormContainer";
import PasswordInput from "../../components/ui/PasswordInput";
import PanelContainer from "../../components/PanelContainer";

interface RecoveryForm {
    password: string,
    repeatPassword: string
}

export default function Recovery({
    onSubmit,
    onBack
}: {
    onSubmit: (password: string) => Promise<string | void>,
    onBack?: () => void
}) {
    const [recoveryMessageOpen, setRecoveryMessageOpen] = useState(false)

    const [isLoading, setIsLoading] = useTransition()

    const {control, handleSubmit, formState: {errors}, setError} = useForm<RecoveryForm>({
        mode: "onSubmit",
        defaultValues: {
            password: "",
            repeatPassword: ""
        }
    })

    const handleRecovery = async (data: RecoveryForm) => {
        if (data.password !== data.repeatPassword)
            return setError("root", {message: "Пароли не совпадают"});

        setIsLoading(async () => {
            const res = await onSubmit(data.password)

            if (typeof res !== "string") {
                return setRecoveryMessageOpen(true)
            } else {
                setError("root", {message: res})
            }
        })
    }


    if (recoveryMessageOpen)
        return (
            <PanelContainer><Message
                title="Восстановление пароля"
                description="Ваш пароль сброшен успешно"
            /><TextButton onClick={onBack}>Вернуться</TextButton></PanelContainer>
        )
    return (
        <PanelContainer>
            <form onSubmit={handleSubmit(handleRecovery)}>
                <Header label="Восстановление пароля" startAdornment={
                    <IconButton aria-label="Назад" disabled={isLoading} onClick={onBack}>
                        <ArrowBackRoundedIcon />
                    </IconButton>
                }/>
                <FormContainer>
                    <Controller
                        name="password"
                        rules={{required: "Введите пароль", minLength: {value: 8, message: "Минимум 8 символов"}, maxLength: {value: 64, message: "Максимум 64 символа"}}}
                        control={control}
                        render={({field}) => (
                            <PasswordInput
                                error={errors.root || errors.password ? true : false}
                                helperText={errors.password?.message}
                                {...field}
                            />
                        )}
                    />
                    <Controller
                        name="repeatPassword"
                        rules={{required: "Повторите пароль"}}
                        control={control}
                        render={({field}) => (
                            <PasswordInput
                                label={"Повтор пароля"}
                                error={errors.root || errors.repeatPassword ? true : false}
                                helperText={errors.repeatPassword?.message}
                                {...field}
                            />
                        )}
                    />
                </FormContainer>
                { errors.root && (
                    <AuthError sx={{mt: 2}}>
                        {errors.root.message}
                    </AuthError>
                )}
                <Button
                    fullWidth
                    variant="contained"
                    type="submit"
                    loading={isLoading}
                    sx={{
                        mt: 4
                    }}
                >
                    Восстановить
                </Button>
            </form>
        </PanelContainer>
    )
}
