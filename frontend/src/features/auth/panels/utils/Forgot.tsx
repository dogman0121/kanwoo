"use client"

import { SubmitEvent, useState, useTransition } from "react";
import { Button, IconButton } from "@mui/material";
import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import Header from "../../components/ui/Header";
import FormContainer from "../../components/ui/FormContainer";
import Input from "../../components/ui/Input";
import ErrorBlock from "../../components/ui/Error";
import PanelContainer from "../../components/PanelContainer";

export default function Forgot({
    onBack,
    onSubmit
}: {
    onBack?: () => void,
    onSubmit: (email: string) => Promise<string | void>
}) {

    const [isPending, startPending] = useTransition()
    const [email, setEmail] = useState("")

    const [error, setError] = useState("");

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault()

        startPending(async () => {
            setError("")
            const result = await onSubmit(email)
            if (typeof result === "string") setError(result)
        })
    }

    return (
        <PanelContainer>
            <form onSubmit={handleSubmit}>
                <Header label="Восстановление пароля" startAdornment={
                    <IconButton aria-label="Назад" disabled={isPending} onClick={onBack}>
                        <ArrowBackRoundedIcon />
                    </IconButton>
                } />
                <FormContainer>
                    <Input
                        label="Email"
                        type="email"
                        required
                        value={email}
                        disabled={isPending}
                        onChange={(event) => setEmail(event.target.value)}
                    />
                    {error && <ErrorBlock>{error}</ErrorBlock>}
                </FormContainer>
                <Button
                    fullWidth
                    variant="contained"
                    type="submit"
                    loading={isPending}
                    sx={{mt: 4}}
                >
                    Получить код
                </Button>
            </form>
        </PanelContainer>
    );
}
