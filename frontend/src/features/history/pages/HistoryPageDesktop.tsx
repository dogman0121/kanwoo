"use client"

import AppPageHeader from "@/components/app/AppPageHeader"
import { useAppSelector } from "@/lib/state/hooks"
import { Container } from "@mui/system"
import HistoryOptions from "../components/HistoryOptions"
import HistoryList from "../components/HistoryList"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { notFound } from "next/navigation"

export default function HistoryPageDesktop() {

    const authProfile = useAppSelector(selectAuthProfile)

    if (!authProfile)
        return notFound()

    return (
        <Container maxWidth="lg" sx={{mt: 10}}>
            <AppPageHeader label="История чтения"/>
            <HistoryOptions />
            <HistoryList />
        </Container>
    )
}
