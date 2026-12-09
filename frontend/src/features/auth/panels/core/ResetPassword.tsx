import { useState } from "react"
import Totp from "../utils/Totp"
import Forgot from "../utils/Forgot"
import Recovery from "../utils/Recovery"
import { useAppDispatch } from "@/lib/state/hooks"
import { getResetPasswordCode, resetPassword, setSection, verifyResetPasswordCode } from "../../states/auth/slice"
import { Section } from "../../types/section"

enum ResetPasswordState {
    WAITING_FOR_EMAIL,
    WAITING_FOR_TOTP,
    WAITING_FOR_NEW_PASSWORD,

}

export default function ResetPassword() {
    const dispatch = useAppDispatch()

    const [email, setEmail] = useState("")
    const [resetToken, setResetToken] = useState("")

    const [
        resetPasswordState,
        setResetPasswordState
    ] = useState<ResetPasswordState>(ResetPasswordState.WAITING_FOR_EMAIL)

    const handleSubmitForgot = async (email: string) => {
        try {
            await dispatch(getResetPasswordCode(email)).unwrap()

            setEmail(email)
            setResetPasswordState(ResetPasswordState.WAITING_FOR_TOTP)
        }
        catch (e) {
            return "Не удалось отправить код. Проверьте email и попробуйте снова."
        }
    }

    const handleResendCode = async () => {
        try {
            await dispatch(getResetPasswordCode(email)).unwrap()
        } catch {
            return "Не удалось отправить код. Попробуйте снова."
        }
    }

    const handleTotpInput = async (code: number) => {
        try {
            const response = await dispatch(verifyResetPasswordCode({code: code, email: email})).unwrap()

            setResetToken(response.data.token)
            setResetPasswordState(ResetPasswordState.WAITING_FOR_NEW_PASSWORD)
        } catch (e) {
            return "Не удалось подтвердить код. Проверьте код и срок его действия."
        }
    }

    const handleResetPassword = async (password: string) => {
        try {
            await dispatch(resetPassword({
                token: resetToken,
                password: password
            })).unwrap()
            setResetToken("")
        } catch (e) {
            if (typeof e === "object" && e !== null && "code" in e) {
                if (e.code == "token_expired") {
                    return "Время действия сессии вышло. Попробуйте заново."
                } else if (e.code == "invalid_token") {
                    return "Произошла ошибка. Попробуйте еще раз."
                }
            }

            return "Произошла неизвестная ошибка. Попробуйте позже."
        }
    }


    if (resetPasswordState == ResetPasswordState.WAITING_FOR_TOTP) {
        return (
            <Totp
                message={`На почту ${email} было направлено письмо с 6-значным кодом. Введите его ниже:`}
                onInput={handleTotpInput}
                onResend={handleResendCode}
                onBack={() => {
                    setEmail("")
                    setResetPasswordState(ResetPasswordState.WAITING_FOR_EMAIL)
                }}
            />
        )
    } else if (resetPasswordState == ResetPasswordState.WAITING_FOR_NEW_PASSWORD) {
        return (
            <Recovery
                onSubmit={handleResetPassword}
                onBack={() => {
                    setEmail("")
                    setResetToken("")
                    setResetPasswordState(ResetPasswordState.WAITING_FOR_EMAIL)
                }}
            />
        )
    }

    return (
        <Forgot
            onSubmit={handleSubmitForgot}
            onBack={() => dispatch(setSection(Section.LOGIN))}
        />
    )
}
