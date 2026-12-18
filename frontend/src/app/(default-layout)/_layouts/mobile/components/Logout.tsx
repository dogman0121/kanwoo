"use client"

import { clientFetch } from "@/lib/fetch/client-fetch.util";
import { Button, ListItemIcon, ListItemText, MenuItem } from "@mui/material"
import LogoutRoundedIcon from '@mui/icons-material/LogoutRounded';

export default function Logout({ asButton = false }: { asButton?: boolean }) {
    const handleLogout = async() => {
        await clientFetch.post("/auth/logout");

        window.location.reload()
    }

    if (asButton) {
        return (
            <Button
                color="error"
                fullWidth
                startIcon={<LogoutRoundedIcon />}
                onClick={handleLogout}
                sx={{ minHeight: 48 }}
            >
                Выйти
            </Button>
        )
    }

    return (
        <MenuItem
            onClick={handleLogout}
        >
            <ListItemIcon>
                <LogoutRoundedIcon />
            </ListItemIcon>
            <ListItemText>
                Выйти
            </ListItemText>
        </MenuItem>
    )
}
