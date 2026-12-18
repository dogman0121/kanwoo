import { Alert, Box, Button, Skeleton } from "@mui/material"
import EditPageContainer from "@/components/edit/EditPageContainer"
import NotificationSettingsForm from "../forms/NotificationSettingsForm"
import useNotificationSettingsForm from "../hooks/useNotificationSettingsForm"
import useUnsavedSettingsWarning from "../hooks/useUnsavedSettingsWarning"
import { AppMobilePageHeader } from "@/components/app/AppPageHeader"
import ProfileSettingsBackLink from "../components/ProfileSettingsBackLink"
import ProfileSettingsMenuButton from "../components/ProfileSettingsMenuButton"

export default function MobileNotificationSettingsPage({ id }: { id: number }) {
    const { methods, status, error, update, retry } = useNotificationSettingsForm(id)
    const { isDirty, isSubmitting } = methods.formState
    useUnsavedSettingsWarning(isDirty)

    return (
        <>
            <AppMobilePageHeader label="Уведомления" startAdornment={<ProfileSettingsMenuButton />} />
            <EditPageContainer sx={{ py: 2, px: { xs: 2, sm: "25px" } }}>
                <ProfileSettingsBackLink isDirty={isDirty} />
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
                {status === "loading" && <Skeleton variant="rounded" height={260} />}
                {status === "error" && (
                    <Alert severity="error" action={<Button onClick={retry}>Повторить</Button>}>
                        Не удалось загрузить уведомления. Проверьте активный профиль.
                    </Alert>
                )}
                {status === "ready" && <NotificationSettingsForm methods={methods} onUpdate={update} />}
                <Box sx={{ mt: 3 }}>
                    <Button variant="contained" type="submit" form="notification-settings" fullWidth
                        loading={isSubmitting} disabled={!isDirty || status !== "ready" || isSubmitting}>
                        Сохранить
                    </Button>
                </Box>
            </EditPageContainer>
        </>
    )
}
