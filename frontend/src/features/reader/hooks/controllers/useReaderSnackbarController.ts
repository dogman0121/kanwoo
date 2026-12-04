import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { useCallback } from "react"
import { closeReaderSnackbar, selectReaderSnackbar, showReaderSnackbar } from "../../states/ui/slice"

export default function useReaderSnackbarController() {
    const dispatch = useAppDispatch()
    const { open, message } = useAppSelector(selectReaderSnackbar)
    const show = useCallback((message: string) => { dispatch(showReaderSnackbar(message)) }, [dispatch])
    const close = useCallback(() => { dispatch(closeReaderSnackbar()) }, [dispatch])

    return { open, message, show, close }
}
