import { Alert, Button, Skeleton } from "@mui/material"
import EditPageContainer from "@/components/edit/EditPageContainer"
import NotificationSettingsForm from "../forms/NotificationSettingsForm"
import useNotificationSettingsForm from "../hooks/useNotificationSettingsForm"
import useUnsavedSettingsWarning from "../hooks/useUnsavedSettingsWarning"
import EditHeader from "@/components/edit/EditHeader"
import EditHeaderNav from "@/components/edit/EditHeaderNav"

export default function DesktopNotificationSettingsPage({ id }: { id: number }) {
    const { methods, status, error, update, retry, discardChanges } = useNotificationSettingsForm(id)
    const { isDirty, isSubmitting } = methods.formState
    useUnsavedSettingsWarning(isDirty)

    return (
        <>
            <EditHeader>Уведомления</EditHeader>
            <EditHeaderNav buttons={
                <>
                    <Button variant="outlined" disabled={!isDirty || isSubmitting} onClick={discardChanges}>
                        Отменить
                    </Button>
                    <Button variant="contained" type="submit" form="notification-settings"
                        loading={isSubmitting} disabled={!isDirty || status !== "ready" || isSubmitting}>
                        Сохранить
                    </Button>
                </>
            } />
            <EditPageContainer sx={{ py: 2, px: { xs: 2, sm: "25px" } }}>
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
                {status === "loading" && <Skeleton variant="rounded" height={260} />}
                {status === "error" && (
                    <Alert severity="error" action={<Button onClick={retry}>Повторить</Button>}>
                        Не удалось загрузить уведомления. Проверьте активный профиль.
                    </Alert>
                )}
                {status === "ready" && <NotificationSettingsForm methods={methods} onUpdate={update} />}
            </EditPageContainer>
        </>
    )
}
