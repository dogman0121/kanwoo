import { ListItemButton, ListItemIcon, ListItemText, MenuItem, Typography, useColorScheme } from "@mui/material"
import ContrastRoundedIcon from '@mui/icons-material/ContrastRounded';

export default function ThemeSwitch({ asButton = false }: { asButton?: boolean }) {
    const {mode, setMode} = useColorScheme()

    const handleSwitchTheme = () => {
        if (mode == "system")
            setMode("light")
        else if (mode == "light")
            setMode("dark")
        else
            setMode("system")
    }
    const content = (
        <>
            <ListItemIcon>
                <ContrastRoundedIcon />
            </ListItemIcon>
            <ListItemText>
                Тема
            </ListItemText>
            <Typography variant="caption">
                {mode == "system" && "системная"}
                {mode == "dark" && "темная"}
                {mode == "light" && "светлая"}
            </Typography>
        </>
    )

    return asButton ? (
        <ListItemButton component="button" type="button" sx={{ width: "100%" }} onClick={handleSwitchTheme}>
            {content}
        </ListItemButton>
    ) : (
        <MenuItem onClick={handleSwitchTheme}>{content}</MenuItem>
    )
}
