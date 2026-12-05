"use client"

import { useId, useRef } from "react"
import { Controller, useForm } from "react-hook-form"
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, Stack, TextField } from "@mui/material"
import AvatarCircleInput from "@/features/profile/components/AvatarCircleInput"
import SlugInput from "@/features/profile/components/SlugInput"
import { useAppDispatch } from "@/lib/state/hooks"
import type { Profile } from "@/types/profile"
import { checkProfileSlug, saveProfile, type ProfileFormValues } from "../states/profiles.slice"

export default function ProfileFormDialog({ profile, onClose, onSaved }: {
    profile?: Profile
    onClose: () => void
    onSaved: () => void
}) {
    const dispatch = useAppDispatch()
    const formId = useId()
    const slugCheck = useRef<{ value: string; result: Promise<boolean | string> } | null>(null)
    const { control, handleSubmit, setError, formState: { isSubmitting, isValid, isValidating } } = useForm<ProfileFormValues>({
        mode: "onChange",
        defaultValues: { avatar: profile?.avatar || null, slug: profile?.slug || "", name: profile?.name || "" },
    })

    const submit = handleSubmit(async values => {
        try {
            await dispatch(saveProfile({ values, profile })).unwrap()
            onSaved()
        } catch (error) {
            if (error && typeof error === "object") {
                for (const field of ["name", "slug", "avatar"] as const) {
                    const messages = (error as Record<string, unknown>)[field]
                    if (Array.isArray(messages)) setError(field, { message: messages.join(" ") })
                }
            }
        }
    })

    return (
        <Dialog open onClose={isSubmitting ? undefined : onClose} fullWidth maxWidth="sm">
            <DialogTitle>{profile ? "Редактирование профиля" : "Создание профиля"}</DialogTitle>
            <DialogContent>
                <form id={formId} onSubmit={submit}>
                    <Stack spacing={3} sx={{ pt: 1 }}>
                        <Controller name="avatar" control={control} render={({ field, fieldState }) => (
                            <Stack sx={{ alignItems: "center" }}>
                                <AvatarCircleInput value={field.value} onChange={field.onChange} />
                                {field.value && <Button onClick={() => field.onChange(null)}>Удалить аватар</Button>}
                                {fieldState.error && <div role="alert">{fieldState.error.message}</div>}
                            </Stack>
                        )} />
                        <Controller name="slug" control={control} rules={{
                            required: "Введите тег",
                            maxLength: { value: 32, message: "Максимум 32 символа" },
                            pattern: { value: /^[a-z0-9_]+$/, message: "Используйте строчные латинские буквы, цифры и _" },
                            validate: async value => {
                                if (value === profile?.slug) return true
                                if (slugCheck.current?.value !== value) {
                                    const result = (async () => {
                                        await new Promise(resolve => setTimeout(resolve, 300))
                                        try {
                                            return await dispatch(checkProfileSlug(value)).unwrap() || "Этот тег занят"
                                        } catch {
                                            slugCheck.current = null
                                            return "Не удалось проверить тег. Попробуйте ещё раз"
                                        }
                                    })()
                                    slugCheck.current = { value, result }
                                }
                                return slugCheck.current.result
                            },
                        }} render={({ field, fieldState }) => (
                            <SlugInput {...field} label="Тег" fullWidth defaultValue={profile?.slug}
                                slugChecking={isValidating} error={!!fieldState.error} helperText={fieldState.error?.message} />
                        )} />
                        <Controller name="name" control={control} rules={{
                            validate: value => !!value.trim() || "Введите имя",
                        }} render={({ field, fieldState }) => (
                            <TextField {...field} label="Имя" fullWidth error={!!fieldState.error} helperText={fieldState.error?.message} />
                        )} />
                    </Stack>
                </form>
            </DialogContent>
            <DialogActions>
                <Button onClick={onClose} disabled={isSubmitting}>Отмена</Button>
                <Button type="submit" form={formId} variant="contained" loading={isSubmitting}
                    disabled={!isValid || isValidating || isSubmitting}>{profile ? "Сохранить" : "Создать"}</Button>
            </DialogActions>
        </Dialog>
    )
}
