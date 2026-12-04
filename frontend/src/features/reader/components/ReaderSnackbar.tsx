import Snackbar from "@mui/material/Snackbar"
import useReaderSnackbarController from "../hooks/controllers/useReaderSnackbarController"
import { Paper } from "@mui/material"

export default function ReaderSnackbar() {
    const { open, message, close } = useReaderSnackbarController()

    return (
        <Snackbar
            key={message}
            open={open}
            autoHideDuration={3000}
            anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
            onClose={(_, reason) => {
                if (reason !== "clickaway") close()
            }}
            style={{ bottom: 100 }}
        >
            <Paper
                role="status"
                sx={{
                    p: 2
                }}
            >
                {message}
            </Paper>
        </Snackbar>
    )
}
