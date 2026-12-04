import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material"
import { useEffect, useState } from "react"
import useTimerController from "../hooks/controllers/useTimerController"

const IDLE_TIMEOUT_MS = 10 * 60 * 1000

export default function AutoplayConfirmation({ enabled, running, onPause, onResume, onStop }: {
    enabled: boolean
    running: boolean
    onPause: () => void
    onResume: () => void
    onStop: () => void
}) {
    const [open, setOpen] = useState(false)
    // AUTOPLAY-003. Долгое чтение в автопрокрутке
    const { schedule, cancel } = useTimerController(() => {
        setOpen(true)
        onPause()
    })

    useEffect(() => {
        if (!running) return

        const resetIdleTimer = () => schedule(IDLE_TIMEOUT_MS)
        resetIdleTimer()
        window.addEventListener("click", resetIdleTimer, true)
        window.addEventListener("keydown", resetIdleTimer, true)

        return () => {
            window.removeEventListener("click", resetIdleTimer, true)
            window.removeEventListener("keydown", resetIdleTimer, true)
            cancel()
        }
    }, [running, schedule, cancel])

    useEffect(() => {
        if (!enabled && open) {
            setOpen(false)
            onResume()
        }
    }, [enabled, open, onResume])

    const handleStop = () => {
        setOpen(false)
        onResume()
        onStop()
    }

    const handleResume = () => {
        setOpen(false)
        onResume()
    }

    return (
        <Dialog 
            open={open} 
            onClose={handleStop} 
            aria-labelledby="reader-autoplay-confirmation"
            slotProps={{
                paper: {
                    elevation: 3,
                    sx: {
                        borderRadius: 3
                    }
                }
            }}
        >
            <DialogTitle id="reader-autoplay-confirmation">Автопрокрутка</DialogTitle>
            <DialogContent>
                Автопрокрутка остановлена. Продолжить?
            </DialogContent>
            <DialogActions>
                <Button variant="contained" color="primary" onClick={handleResume} autoFocus>Да</Button>
            </DialogActions>
        </Dialog>
    )
}
