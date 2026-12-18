import MenuRoundedIcon from "@mui/icons-material/MenuRounded"
import { IconButton } from "@mui/material"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { selectProfileSettingsDrawerOpen, setProfileSettingsDrawerOpen } from "../states/navigation.slice"

export const profileSettingsNavigationId = "profile-settings-navigation"

export default function ProfileSettingsMenuButton() {
    const dispatch = useAppDispatch()
    const open = useAppSelector(selectProfileSettingsDrawerOpen)

    return (
        <IconButton
            aria-label="Разделы настроек"
            aria-expanded={open}
            aria-controls={open ? profileSettingsNavigationId : undefined}
            onClick={() => dispatch(setProfileSettingsDrawerOpen(true))}
        >
            <MenuRoundedIcon />
        </IconButton>
    )
}
