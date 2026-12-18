import { useState } from "react"
import { useForm } from "react-hook-form"
import { useRouter } from "next/navigation"
import type { AuthProfile } from "@/types/profile"
import { useAppDispatch } from "@/lib/state/hooks"
import { openSnackbar } from "@/features/global/states/app/slice"
import { saveProfile, type ProfileFields } from "../states/settings"

function fields(profile: AuthProfile): ProfileFields {
    return {
        name: profile.name, slug: profile.slug, about: profile.about ?? "", links: profile.links ?? [],
        avatar: profile.avatar || null, cover: profile.cover || null,
    }
}

export default function useProfileSettingsForm(profile: AuthProfile) {
    const methods = useForm<ProfileFields>({ defaultValues: fields(profile), mode: "onChange" })
    const { reset } = methods
    const dispatch = useAppDispatch()
    const router = useRouter()
    const [error, setError] = useState("")

    async function update(values: ProfileFields) {
        setError("")
        try {
            const updated = await dispatch(saveProfile({ profile, values })).unwrap()
            reset(fields(updated))
            dispatch(openSnackbar({ type: "success", message: "Изменения сохранены" }))
            router.refresh()
        } catch (code) {
            if (code === "slug_taken" || code === "invalid_slug") {
                methods.setError("slug", { message: "Этот тег недоступен" }, { shouldFocus: true })
            } else if (code === "profile_changed") {
                setError("Активный профиль изменился. Обновите страницу.")
            } else {
                setError("Не удалось сохранить профиль. Проверьте поля и попробуйте ещё раз.")
            }
        }
    }

    return {
        methods,
        update,
        error,
        discardChanges: () => {
            reset()
            setError("")
        },
    }
}
