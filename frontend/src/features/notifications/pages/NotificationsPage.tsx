"use client"

import { useEffect, useRef } from "react"
import { Box, Container, Typography } from "@mui/material"
import { notFound } from "next/navigation"
import { AppMobilePageHeader, BackButton } from "@/components/app/AppPageHeader"
import MobileContainer from "@/components/MobileContainer"
import { selectAuthProfile } from "@/features/auth/states/auth-profile/auth-profile.slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { loadPageNotifications, readAllNotifications } from "../states/slice"
import NotificationsPageList from "../components/NotificationsPageList"
import NotificationsOptions from "../components/NotificationsOptions"

export default function NotificationsPage({ desktop = false }: { desktop?: boolean }) {
    const dispatch = useAppDispatch()
    const profile = useAppSelector(selectAuthProfile)
    const profileID = profile?.id
    const openedProfile = useRef<number | null>(null)

    useEffect(() => {
        if (profileID == null || openedProfile.current === profileID) return
        openedProfile.current = profileID

        dispatch(readAllNotifications()).then(result => {
            if (readAllNotifications.rejected.match(result)) dispatch(loadPageNotifications())
        })
    }, [dispatch, profileID])

    if (!profile)
        return notFound()

    const content = (
        <>
            <Box
                sx={{
                    display: "flex",
                    justifyContent: "flex-end",
                    py: 2
                }}
            >
                <NotificationsOptions />
            </Box>
            <NotificationsPageList />
        </>
    )

    return desktop ? (
        <Container
            maxWidth="lg"
            sx={{ mt: 10 }}
        >
            <Typography variant="h1">
                Уведомления
            </Typography>
            {content}
        </Container>
    ) : (
        <>
            <AppMobilePageHeader
                label="Уведомления"
                startAdornment={<BackButton />}
            />
            <MobileContainer>
                {content}
            </MobileContainer>
        </>
    )
}
