"use client"

import { Box, Button, Typography } from "@mui/material";
import ErrorBlock from "../../components/ui/Error";
import { Controller, useForm } from "react-hook-form";
import AuthPasswordInput from "../../components/ui/PasswordInput";
import TextButton from "../../components/ui/TextButton";
import AuthOauth from "../../components/Oauth";
import { YandexOauthResponse } from "@/lib/yandex-oauth/YandexOauthScript";
import FormContainer from "../../components/ui/FormContainer";
import OrDivider from "../../components/ui/OrDivider";
import Input from "../../components/ui/Input";
import Header from "../../components/ui/Header";
import { AuthSection } from "@/features/auth/types";
import { useAppDispatch } from "@/lib/state/hooks";
import { login, loginWithYandex, setSection } from "@/features/auth/states/auth/slice";
import { useState, useTransition } from "react";
import { AuthProfile } from "@/types/profile";
import ProfileChoose from "./ProfileChoose";
import { ProfileCreate } from "./ProfileCreate";
import PanelContainer from "../../components/PanelContainer";

interface LoginForm {
    email: string,
    password: string
}

export default function Login({
    onSuccess
}: {
    onSuccess?: () => void
}) {
    const dispatch = useAppDispatch()
    const [profileStep, setProfileStep] = useState<"choose" | "create" | null>(null)
    const [profiles, setProfiles] = useState<AuthProfile[]>([])

    const handleAuthenticated = (profiles: AuthProfile[]) => {
        setProfiles(profiles)
        setProfileStep(profiles.length ? "choose" : "create")
    }

    const [isLoading, setIsLoading] = useTransition()

    const {control, handleSubmit, setError, formState: {errors}} = useForm<LoginForm>({
        mode: "onSubmit",
        defaultValues: {
            email: "",
            password: ""
        }
    })

    const handleLogin = async(data: LoginForm) => {
        setIsLoading(async () => {
            try {
                const {response} = await dispatch(
                    login({
                        email: data.email,
                        password: data.password
                    })
                ).unwrap()
                handleAuthenticated(response.data)
            } catch (error) {
                const invalidCredentials = typeof error === "object" && error !== null && "code" in error && error.code === "invalid_credentials"
                setError("root", {message: invalidCredentials ? "Неправильная почта или пароль" : "Не удалось войти. Попробуйте снова."})
            }
        })
    }

    const handleYandexAuth = async(data: YandexOauthResponse) => {
        setIsLoading(async () => {
            try {
                const {response} = await dispatch(loginWithYandex({
                    accessToken: data.access_token,
                    tokenType: data.token_type,
                    expiresIn: data.expires_in,
                    extraData: data.extraData
                })).unwrap()
                handleAuthenticated(response.data)
            } catch {
                setError("root", {message: "Не удалось войти через Яндекс. Попробуйте снова."})
            }
        })
    }

    if (profileStep === "create") {
        return <ProfileCreate onBack={() => setProfileStep(profiles.length ? "choose" : null)} onCreated={profile => {
            setProfiles([...profiles, profile])
            setProfileStep("choose")
        }}/>
    }

    if (profileStep === "choose") {
        return <ProfileChoose profiles={profiles} onBack={() => setProfileStep(null)}
            onCreate={() => setProfileStep("create")} onSuccess={onSuccess}/>
    }

    return (
        <PanelContainer>
            <form onSubmit={handleSubmit(handleLogin)}>
                <Box
                    sx={{
                        display: "flex",
                        flexDirection: "column"
                    }}
                >
                    <Header label="Авторизация"/>
                    <FormContainer>
                        { errors.root && (
                            <ErrorBlock>
                                {errors.root.message}
                            </ErrorBlock>
                        )}
                        <Controller
                            name="email"
                            control={control}
                            rules={{
                                required: true
                            }}
                            render={({field}) => (
                                <Input
                                    type="email"
                                    label="Почта"
                                    variant="outlined"
                                    fullWidth
                                    error={errors.root ? true : false}
                                    {...field}
                                />
                            )}
                        />
                        <Controller
                            name="password"
                            control={control}
                            rules={{
                                required: true,
                            }}
                            render={({field}) => (
                                <AuthPasswordInput
                                    fullWidth
                                    error={errors.root ? true : false}
                                    {...field}
                                />
                            )}
                        />
                    </FormContainer>
                    <OrDivider />
                    <AuthOauth onYandexAuth={handleYandexAuth}/>
                    <TextButton
                        sx={{
                            mt: "10px",
                        }}
                        onClick={() => dispatch(setSection(AuthSection.FORGOT))}
                    >
                        Забыли пароль?
                    </TextButton>
                    <Button
                        fullWidth
                        variant="contained"
                        type="submit"
                        autoFocus
                        loading={isLoading}
                        sx={{
                            mt: 2
                        }}
                    >
                        Войти
                    </Button>
                    <Box
                        sx={{
                            display: "flex",
                            justifyContent: "center",
                            flexDirection: "column",
                            mt: 1
                        }}
                    >
                        <Typography sx={{textAlign: "center"}}>Нет учетной записи?</Typography>
                        <TextButton
                            onClick={() => dispatch(setSection(AuthSection.REGISTER))}
                        >
                            Зарегистрироваться
                        </TextButton>
                    </Box>
                </Box>
            </form>
        </PanelContainer>
    )
}
