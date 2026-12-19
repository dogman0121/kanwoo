"use client"

import { routes, toHref } from "@/constants/routes/main.routes";
import { AuthProfile } from "@/types/profile";
import { Avatar, Box, ListItem, MenuItem, Typography, useTheme } from "@mui/material";
import Link from "next/link";

export default function Profile({profile}: {profile: AuthProfile}) {
    const theme = useTheme()

    return (
        <MenuItem
            component={Link}
            href={toHref(routes.profiles.item, {slug: profile.slug})}
            sx={{
                gap: theme.spacing(3)
            }}
        >
            <Avatar 
                src={profile.avatar}
                sx={{
                    width: "50px",
                    height: "50px"
                }}
            />
            <Box>
                <Typography variant="caption">Ваш профиль</Typography>
                <Box>
                    <Typography 
                        sx={{
                            fontWeight: 600,
                            fontSize: "16px"
                        }}
                    >
                        {profile.name}
                    </Typography>
                    <Typography>@{profile.slug}</Typography>
                </Box>
                
            </Box>
        </MenuItem>
    )
}