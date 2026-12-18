import { Alert, Button } from "@mui/material"
import EditHeader from "@/components/edit/EditHeader"
import EditHeaderNav from "@/components/edit/EditHeaderNav"
import EditPageContainer from "@/components/edit/EditPageContainer"
import type { AuthProfile } from "@/types/profile"
import UpdateProfileForm from "../forms/UpdateProfileForm"
import useProfileSettingsForm from "../hooks/useProfileSettingsForm"
import useUnsavedSettingsWarning from "../hooks/useUnsavedSettingsWarning"

export default function DesktopProfileSettingsPage({ profile }: { profile: AuthProfile }) {
    const { methods, update, error, discardChanges } = useProfileSettingsForm(profile)
    const { isDirty, isValid, isValidating, isSubmitting } = methods.formState
    useUnsavedSettingsWarning(isDirty)

    return (
        <>
            <EditHeader>Основная информация</EditHeader>
            <EditHeaderNav buttons={
                <>
                    <Button variant="outlined" disabled={!isDirty || isSubmitting} onClick={discardChanges}>
                        Отменить
                    </Button>
                    <Button 
                        variant="contained" 
                        type="submit" 
                        form="profile-settings"
                        loading={isSubmitting}
                        disabled={!isDirty || !isValid || isValidating || isSubmitting}
                    >
                        Сохранить
                    </Button>
                </>
            } />
            <EditPageContainer sx={{ py: 2, px: { xs: 2, sm: "25px" } }}>
                <UpdateProfileForm methods={methods} onUpdate={update} />
            </EditPageContainer>
        </>
    )
}
