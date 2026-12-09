import { Button, IconButton, Typography } from "@mui/material"
import PanelContainer from "../../components/PanelContainer"
import Header from "../../components/ui/Header"
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import FormContainer from "../../components/ui/FormContainer";
import TotpInput from "../../components/ui/TotpInput";
import ErrorBlock from "../../components/ui/Error";
import useTimer from "../../hooks/useTimer";
import { useState, useTransition } from "react";

export default function Totp({
    message,
    onInput,
    onResend,
    onBack
}: {
    message?: string,
    onInput: (code: number) => Promise<string | void>,
    onResend: () => Promise<string | void>,
    onBack?: () => void
}) {
    const RESEND_CODE_TIMEOUT = 40

    const [timeRemaining, setTimeRemaining] = useTimer(RESEND_CODE_TIMEOUT)
    const [totpError, setTotpError] = useState<string | null>(null)
    const [isPending, startPending] = useTransition()

    const handleChange = (code?: number) => {
        if (typeof code == "undefined" || code < 100000)
            return setTotpError(null)

        startPending(async () => {
            const res = await onInput(code)

            if (typeof res === "string") {
                setTotpError(res)
            } else {
                setTotpError(null)
            }
        })
    }

    const handleResendCode = () => {
        startPending(async () => {
            const result = await onResend()
            if (typeof result === "string") {
                setTotpError(result)
            } else {
                setTotpError(null)
                setTimeRemaining(RESEND_CODE_TIMEOUT)
            }
        })
    }

    return (
        <PanelContainer>
            <Header
                label="Подтверждение"
                startAdornment={
                    <IconButton aria-label="Назад" disabled={isPending} onClick={onBack}>
                        <ArrowBackRoundedIcon />
                    </IconButton>
                }
            />
            {message && (
                <Typography
                    sx={{
                        mt: 1
                    }}
                >
                    {message}
                </Typography>
            )}
            <FormContainer>
                <TotpInput
                    label="Код из письма"
                    disabled={isPending}
                    onChange={handleChange}
                    error={totpError != null}
                />
                {totpError && (
                    <ErrorBlock>{totpError}</ErrorBlock>
                )}
            </FormContainer>
            <Button
                fullWidth
                variant="contained"
                color="primary"
                disabled={timeRemaining != 0}
                loading={isPending}
                onClick={() => {
                    handleResendCode()
                }}
                sx={{
                    mt: 3
                }}
            >
                {timeRemaining != 0 ?
                    <>Отправить снова ({timeRemaining} сек.)</>
                    :
                    <>Отправить снова</>
                }
            </Button>
        </PanelContainer>
    )
}
