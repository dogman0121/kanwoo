import AssistantIcon from '@mui/icons-material/Assistant';
import { Box, Button, Stack, Typography } from "@mui/material"
import { headers } from "next/headers"
import type { ReactNode } from "react"
import { routes } from "@/constants/routes/main.routes"

export default async function StudioLayout({ children }: { children: ReactNode }) {
    const device = (await headers()).get("X-Device-Type")

    if (device === "mobile") {
        return (
            <Stack
                component="main"
                spacing={3}
                sx={{
                    minHeight: "calc(100dvh - 56px)",
                    alignItems: "center",
                    justifyContent: "center",
                    textAlign: "center",
                    px: 4,
                    py: 6,
                }}
            >
                <Box
                    sx={{
                        display: "grid",
                        placeItems: "center",
                        width: 72,
                        height: 72,
                        borderRadius: "20px",
                        color: "#fff",
                        background: "linear-gradient(135deg, #bf04a0 0%, #6828c7 100%)",
                    }}
                >
                    <AssistantIcon sx={{ fontSize: 36 }} />
                </Box>
                <Stack spacing={1} sx={{ maxWidth: 340 }}>
                    <Typography component="h1" variant="h1" sx={{ lineHeight: 1.25 }}>
                        Студия доступна на компьютере
                    </Typography>
                    <Typography color="text.secondary">
                        Чтобы пользоваться возможностями Студии, откройте её на компьютере.
                    </Typography>
                </Stack>
                <Button href={routes.index} variant="contained">
                    На главную
                </Button>
            </Stack>
        )
    }

    return children
}
