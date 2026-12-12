"use client"

import { Box, Container, Typography } from "@mui/material"
import { notFound } from "next/navigation"
import { AppMobilePageHeader, BackButton } from "@/components/app/AppPageHeader"
import MobileContainer from "@/components/MobileContainer"
import { selectAuthProfile } from "@/features/auth/states/auth-profile/auth-profile.slice"
import { useAppSelector } from "@/lib/state/hooks"
import NotificationsList from "../components/NotificationsList"
import NotificationsOptions from "../components/NotificationsOptions"

export default function NotificationsPage({ desktop = false }: { desktop?: boolean }) {
    const profile = useAppSelector(selectAuthProfile)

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
            <NotificationsList />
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
