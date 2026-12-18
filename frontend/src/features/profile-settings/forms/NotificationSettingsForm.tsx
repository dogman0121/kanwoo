import { Box, Stack } from "@mui/material"
import { FormProvider, type UseFormReturn } from "react-hook-form"
import EditInputLabel from "@/components/edit/Label"
import type { Preferences } from "../states/settings"
import NotificationCheckboxInput from "./inputs/NotificationCheckboxInput"

type Props = {
    methods: UseFormReturn<Preferences>
    onUpdate: (values: Preferences) => Promise<void>
}

export default function NotificationSettingsForm({ methods, onUpdate }: Props) {
    return (
        <FormProvider {...methods}>
            <form id="notification-settings" onSubmit={methods.handleSubmit(onUpdate)}>
                <Stack component="fieldset" disabled={methods.formState.isSubmitting}
                    spacing={4} sx={{ border: 0, m: 0, p: 0, minWidth: 0 }}>
                    <Box>
                        <EditInputLabel>Активность профиля</EditInputLabel>
                        <NotificationCheckboxInput name="profile_new_subscriptions" label="Новые подписчики"
                            description="Когда кто-то подписывается на ваш профиль." />
                    </Box>
                    <Stack>
                        <EditInputLabel>Комментарии</EditInputLabel>
                        <NotificationCheckboxInput name="comment_replies" label="Ответы на комментарии"
                            description="Когда кто-то отвечает на ваш комментарий." />
                        <NotificationCheckboxInput name="comment_likes" label="Лайки комментариев"
                            description="Когда кому-то нравится ваш комментарий." />
                    </Stack>
                    <Box>
                        <EditInputLabel>Обновления</EditInputLabel>
                        <NotificationCheckboxInput name="translation_new_chapters" label="Новые главы"
                            description="Когда выходит новая глава перевода, на который вы подписаны." />
                    </Box>
                </Stack>
            </form>
        </FormProvider>
    )
}
