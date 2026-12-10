"use client"

import { AppMobilePageHeader, BackButton } from "@/components/app/AppPageHeader"
import MobileContainer from "@/components/MobileContainer"
import { useAppSelector } from "@/lib/state/hooks"
import HistoryOptions from "../components/HistoryOptions"
import HistoryList from "../components/HistoryList"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { notFound } from "next/navigation"

export default function HistoryPageMobile() {

    const authProfile = useAppSelector(selectAuthProfile)

    if (!authProfile)
        return notFound()

    return (
        <>
            <AppMobilePageHeader
                startAdornment={
                    <BackButton />
                }
                label="История"
            />
            <MobileContainer>
                <HistoryOptions />
                <HistoryList />
            </MobileContainer>
        </>
    )
}
