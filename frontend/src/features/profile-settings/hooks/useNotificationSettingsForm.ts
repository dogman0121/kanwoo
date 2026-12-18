import { useEffect, useState } from "react"
import { useForm } from "react-hook-form"
import { openSnackbar } from "@/features/global/states/app/slice"
import { useAppDispatch } from "@/lib/state/hooks"
import { loadPreferences, savePreferences, type Preferences } from "../states/settings"

export default function useNotificationSettingsForm(id: number) {
    const dispatch = useAppDispatch()
    const methods = useForm<Preferences>()
    const { reset } = methods
    const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
    const [error, setError] = useState("")

    useEffect(() => {
        if (status !== "loading") return
        const request = dispatch(loadPreferences(id))
        request.unwrap().then(values => {
            reset(values)
            setStatus("ready")
        }).catch(reason => {
            if (reason.name !== "AbortError") setStatus("error")
        })
        return () => request.abort()
    }, [dispatch, id, reset, status])

    async function update(values: Preferences) {
        setError("")
        try {
            reset(await dispatch(savePreferences(values)).unwrap())
            dispatch(openSnackbar({ type: "success", message: "Изменения сохранены" }))
        } catch {
            setError("Не удалось сохранить настройки. Проверьте активный профиль и повторите попытку.")
        }
    }

    function discardChanges() {
        reset()
        setError("")
    }

    return { methods, status, error, update, discardChanges, retry: () => setStatus("loading") }
}
