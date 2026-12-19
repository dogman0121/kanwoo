import { Alert, Box, Button } from "@mui/material"
import { AppMobilePageHeader } from "@/components/app/AppPageHeader"
import EditPageContainer from "@/components/edit/EditPageContainer"
import type { AuthProfile } from "@/types/profile"
import UpdateProfileForm from "../forms/UpdateProfileForm"
import useProfileSettingsForm from "../hooks/useProfileSettingsForm"
import useUnsavedSettingsWarning from "../hooks/useUnsavedSettingsWarning"
import ProfileSettingsBackLink from "../components/ProfileSettingsBackLink"
import ProfileSettingsMenuButton from "../components/ProfileSettingsMenuButton"

export default function MobileProfileSettingsPage({ profile }: { profile: AuthProfile }) {
    const { methods, update, error } = useProfileSettingsForm(profile)
    const { isDirty, isValid, isValidating, isSubmitting } = methods.formState
    useUnsavedSettingsWarning(isDirty)

    return (
        <>
            <AppMobilePageHeader 
                label="Основная информация" 
                startAdornment={<ProfileSettingsMenuButton />}
            />
            <EditPageContainer sx={{ py: 2, px: { xs: 2, sm: "25px" } }}>
                <ProfileSettingsBackLink isDirty={isDirty} />
                {error && <Alert severity="error" sx={{ mb: 2 }}>{error}</Alert>}
                <UpdateProfileForm methods={methods} onUpdate={update} />
                <Box sx={{ mt: 3 }}>
                    <Button variant="contained" type="submit" form="profile-settings" fullWidth
                        loading={isSubmitting}
                        disabled={!isDirty || !isValid || isValidating || isSubmitting}>
                        Сохранить
                    </Button>
                </Box>
            </EditPageContainer>
        </>
    )
}
