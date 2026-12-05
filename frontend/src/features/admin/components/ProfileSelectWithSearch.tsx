"use client"

import { useEffect, useState } from "react"
import { Autocomplete, Avatar, Box, TextField, Typography } from "@mui/material"
import type { Profile } from "@/types/profile"

export type ProfileOption = Pick<Profile, "id" | "name" | "slug" | "avatar">

type Props = {
    value: ProfileOption | null
    onChange: (profile: ProfileOption | null) => void
    searchProfiles: (query: string) => Promise<ProfileOption[]>
    label?: string
    disabled?: boolean
}

export default function ProfileSelectWithSearch({
    value,
    onChange,
    searchProfiles,
    label = "Профиль",
    disabled,
}: Props) {
    const [query, setQuery] = useState("")
    const [options, setOptions] = useState<ProfileOption[]>([])
    const [loading, setLoading] = useState(false)
    const [failed, setFailed] = useState(false)

    useEffect(() => {
        if (!query || disabled) return

        let active = true
        const timer = setTimeout(async () => {
            try {
                const profiles = await searchProfiles(query)
                if (active) setOptions(profiles)
            } catch {
                if (active) setFailed(true)
            } finally {
                if (active) setLoading(false)
            }
        }, 300)

        return () => {
            clearTimeout(timer)
            active = false
        }
    }, [disabled, query, searchProfiles])

    return (
        <Autocomplete
            value={value}
            disabled={disabled}
            options={options}
            loading={loading}
            filterOptions={profiles => profiles}
            getOptionKey={profile => profile.id}
            getOptionLabel={profile => profile.name}
            isOptionEqualToValue={(option, selected) => option.id === selected.id}
            onChange={(_, profile) => onChange(profile)}
            onInputChange={(_, input, reason) => {
                const nextQuery = reason === "input" ? input.trim() : ""
                if (nextQuery === query) return
                setQuery(nextQuery)
                setOptions([])
                setFailed(false)
                setLoading(Boolean(nextQuery))
            }}
            loadingText="Поиск профилей…"
            noOptionsText={query ? "Профили не найдены" : "Введите имя профиля"}
            renderValue={(profile, getItemProps) => {
                const { onDelete, ...itemProps } = getItemProps()

                return (
                    <Box
                        {...itemProps}
                        sx={{ display: "flex", alignItems: "center", gap: 1 }}
                    >
                        <Avatar src={profile.avatar} sx={{ width: 24, height: 24 }} />
                        <Typography variant="body2">{profile.name}</Typography>
                    </Box>
                )
            }}
            renderOption={({ key, ...props }, profile) => (
                <Box component="li" key={key} {...props} sx={{ gap: 1.5 }}>
                    <Avatar src={profile.avatar} sx={{ width: 32, height: 32 }} />
                    <Box>
                        <Typography variant="body2">{profile.name}</Typography>
                        <Typography variant="caption" color="text.secondary">@{profile.slug}</Typography>
                    </Box>
                </Box>
            )}
            renderInput={params => (
                <TextField
                    {...params}
                    label={label}
                    error={failed}
                    helperText={failed ? "Не удалось загрузить профили" : undefined}
                />
            )}
        />
    )
}
