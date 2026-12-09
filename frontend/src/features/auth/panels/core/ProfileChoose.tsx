"use client"

import { Alert, Avatar, Button, IconButton, ListItemAvatar, ListItemButton, ListItemText, Stack, Typography } from "@mui/material"
import Header from "../../components/ui/Header"
import { useAppDispatch } from "@/lib/state/hooks"
import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded"
import FormContainer from "../../components/ui/FormContainer"
import { chooseProfile } from "@/features/auth/states/auth/slice"
import { setAuthProfile } from "../../states/auth-profile/auth-profile.slice"
import { AuthProfile, Profile } from "@/types/profile"
import { useState, useTransition } from "react"
import PanelContainer from "../../components/PanelContainer"

function ProfileItemButton({profile, onClick, disabled}: {profile: Profile, onClick: () => void, disabled: boolean}) {
    return (
        <ListItemButton
            onClick={onClick}
            disabled={disabled}
            sx={[
                {
                    borderRadius: 1,
                    backgroundColor: '#F9F9F9'
                },
                (theme) => theme.applyStyles("dark", {
                    backgroundColor: '#373737'
                })
            ]}
        >
            <ListItemAvatar>
                <Avatar src={profile.avatar}/>
            </ListItemAvatar>
            <ListItemText>
                <Typography>{profile.name}</Typography>
            </ListItemText>
        </ListItemButton>
    )
}

export default function ProfileChoose({
    profiles,
    onSuccess,
    onCreate,
    onBack
}: {
    profiles: AuthProfile[],
    onSuccess?: () => void,
    onCreate: () => void,
    onBack: () => void
}) {
    const dispatch  = useAppDispatch()

    const [isChoosing, startChoosing] = useTransition()
    const [chooseFailed, setChooseFailed] = useState(false)

    const handleChooseProfile = (profile: AuthProfile) => {
        if (isChoosing) return

        setChooseFailed(false)

        startChoosing(async () => {
            try {
                await dispatch(chooseProfile(profile.id)).unwrap()
            } catch {
                setChooseFailed(true)
                return
            }

            dispatch(setAuthProfile(profile))
            onSuccess?.()
        })
    }

    return (
        <PanelContainer>
            <Header
                label="Выбор профиля"
                startAdornment={
                    <IconButton aria-label="Назад" disabled={isChoosing} onClick={onBack}>
                        <ArrowBackRoundedIcon />
                    </IconButton>
                }
            />
            <FormContainer>
                {chooseFailed && <Alert severity="error">Не удалось выбрать профиль. Попробуйте ещё раз.</Alert>}
                <Stack
                    spacing={2}
                >
                    {profiles.map(profile => (
                        <ProfileItemButton
                            key={`auth_profile_${profile.id}`}
                            profile={profile}
                            disabled={isChoosing}
                            onClick={() => handleChooseProfile(profile)}
                        />
                    ))}
                </Stack>
            </FormContainer>
            <Button
                variant="contained"
                color="primary"
                fullWidth
                disabled={isChoosing}
                onClick={onCreate}
                sx={{
                    mt: 4
                }}
            >
                Создать
            </Button>
        </PanelContainer>
    )
}
