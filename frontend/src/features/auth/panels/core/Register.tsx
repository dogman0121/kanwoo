import { useState, useTransition } from "react";
import { Box, Button, Typography } from "@mui/material";
import AppSnackbar from "@/components/app/AppSnackbar";
import { Controller, useForm } from "react-hook-form";
import Header from "../../components/ui/Header";
import FormContainer from "../../components/ui/FormContainer";
import Input from "../../components/ui/Input";
import PasswordInput from "../../components/ui/PasswordInput";
import TextButton from "../../components/ui/TextButton";
import { useAppDispatch } from "@/lib/state/hooks";
import { getRegisterCode, register, setSection } from "@/features/auth/states/auth/slice";
import { AuthSection } from "@/features/auth/types";
import { setAuthProfile } from "../../states/auth-profile/auth-profile.slice";
import { AuthProfile } from "@/types/profile";
import ProfileChoose from "./ProfileChoose";
import { ProfileCreate } from "./ProfileCreate";
import Totp from "../utils/Totp";
import PanelContainer from "../../components/PanelContainer";

interface RegisterForm {
    name: string,
    email: string,
    password: string
}


export default function AuthRegister({
    onSuccess
}: {
    onSuccess?: () => void
}) {
    const dispatch = useAppDispatch()

    const [profiles, setProfiles] = useState<AuthProfile[]>([])
    const [profileStep, setProfileStep] = useState<"choose" | "create" | null>(null)
    const [isLoading, setIsLoading] = useTransition()

    // totp form
    const [totpOpen, setTotpOpen] = useState(false)

    // register form
    const [errorSnackbarOpen, setErrorSnackbarOpen] = useState(false)
    const [registerData, setRegisterData] = useState<RegisterForm | undefined>(undefined)

    const {control, handleSubmit, setError, formState: {errors}} = useForm<RegisterForm>({
        mode: "onChange",
        defaultValues: {
            name: "",
            email: "",
            password: ""
        }
    })

    const onTotp = async (code: number) => {
        if (!registerData) {
            throw Error("No register data provided.")
        }

        try {
            const response = await dispatch(
                register({
                    code: code,
                    name: registerData.name,
                    email: registerData?.email,
                    password: registerData?.password
                })
            ).unwrap()

            setTotpOpen(false)
            setRegisterData(undefined)
            setProfiles(response.data)
            setProfileStep(response.data.length ? "choose" : "create")
            if (response.metadata.created && response.data[0]) {
                dispatch(setAuthProfile(response.data[0]))
                onSuccess?.()
            }
        }
        catch (e) {
            if (typeof e === "object" && e !== null && "code" in e) {
                if (e.code == "invalid_code" || e.code == "code_expired") {
                    return "Неправильный код"
                }
            }

            return "Не удалось завершить регистрацию. Проверьте данные и попробуйте снова."
        }
    }

    const sendCode = async (email: string) => {
        await dispatch(getRegisterCode(email)).unwrap()
    }

    const handleSendCode = async () => {
        const email = registerData?.email
        if (!email)
            throw new Error("Cant get an email")

        try {
            await sendCode(email)
        } catch {
            return "Не удалось отправить код. Попробуйте снова."
        }

    }

    const onRegister = async (data: RegisterForm) => {
        if (!data)
            return setErrorSnackbarOpen(true)

        setIsLoading(async () => {
            try {
                await sendCode(data.email)

                setTotpOpen(true)
                setRegisterData(data)
            } catch (e) {
                if (typeof e === "object" && e !== null && "code" in e) {
                    if (e.code == "email_exists") {
                        setError("email", {message: "Данная почта занята. Попробуйте другую."})
                    } else {
                        setErrorSnackbarOpen(true)
                    }

                } else {
                    setErrorSnackbarOpen(true)
                }
            }
        })
    }

    if (profileStep === "create") {
        return <ProfileCreate onBack={() => setProfileStep("choose")} onCreated={profile => {
            setProfiles([...profiles, profile])
            setProfileStep("choose")
        }}/>
    }

    if (profileStep === "choose") {
        return <ProfileChoose profiles={profiles} onBack={() => {
            setProfileStep(null)
            setTotpOpen(false)
        }} onCreate={() => setProfileStep("create")} onSuccess={onSuccess}/>
    }

    if (totpOpen) {
        return(
            <Totp
                message={`На почту ${registerData?.email} было направлено письмо с 6-значным кодом. Введите его ниже:`}
                onInput={onTotp}
                onResend={handleSendCode}
                onBack={() => setTotpOpen(false)}
            />
        )
    }

    return (
        <PanelContainer>
            <form onSubmit={handleSubmit(onRegister)}>
                <Box
                    sx={{
                        display: "flex",
                        flexDirection: "column",
                        justifyContent: "center"
                    }}
                >
                    <Header label="Регистрация"/>
                    <FormContainer>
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
                                    type="text"
                                    error={!!fieldState.error}
                                    helperText={fieldState.error?.message}
                                    {...field}
                                />
                            )}
                        />
                        <Controller
                            control={control}
                            name="email"
                            rules={{required: "Введите почту"}}
                            render={({field}) => (
                                <Input
                                    label="Почта"
                                    type="email"
                                    error={errors.email ? true : false}
                                    helperText={errors.email?.message}
                                    {...field}
                                />
                            )}
                        />
                        <Controller
                            control={control}
                            name="password"
                            rules={{required: "Введите пароль", minLength: {value: 8, message: "Минимум 8 символов"}, maxLength: {value: 64, message: "Максимум 64 символа"}}}
                            render={({field}) => (
                                <PasswordInput
                                    error={errors.password ? true : false}
                                    helperText={errors.password?.message}
                                    {...field}
                                />
                            )}
                        />
                    </FormContainer>
                    <Button
                        fullWidth
                        type="submit"
                        variant="contained"
                        loading={isLoading}
                        autoFocus
                        sx={{
                            mt: 4
                        }}
                    >
                        Зарегистрироваться
                    </Button>
                    <Box
                        sx={{
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "center",
                            mt: "5px"
                        }}
                    >
                        <Typography sx={{textAlign: "center"}}>Уже есть аккаунт?</Typography>
                        <TextButton
                            onClick={()=>{
                                dispatch(setSection(AuthSection.LOGIN))
                            }}
                        >
                            Войти
                        </TextButton>
                    </Box>
                    <AppSnackbar
                        open={errorSnackbarOpen}
                        onClose={() => setErrorSnackbarOpen(false)}
                        variant="error"
                        message="При отправке данных произошла ошибка"
                    />
                </Box>
            </form>
        </PanelContainer>
    )
}
