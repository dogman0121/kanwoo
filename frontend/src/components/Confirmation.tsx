import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material";
import { cloneElement, ReactElement, useState } from "react"

export default function Confirmation({
    children,
    onConfirm,
    message = "Вы уверены сделать это?"
}: {
    children: ReactElement<{onClick: (event: PointerEvent) => void}>,
    onConfirm: () => void,
    message?: string
}) {

    const [dialogOpen, setDialogOpen] = useState(false)

    const handleClick = () => {
        setDialogOpen(true)
    }

    return (
        <>
            {cloneElement(children, {onClick: handleClick})}
            <Dialog
                open={dialogOpen}
                onClose={() => setDialogOpen(false)}
            >
                <DialogTitle>
                    Подтверждение
                </DialogTitle>
                <DialogContent>
                    {message}
                </DialogContent>
                <DialogActions>
                    <Button 
                        variant="outlined"
                        onClick={() => setDialogOpen(false)}
                    >
                        Нет
                    </Button>
                    <Button 
                        variant="contained"
                        onClick={() => {
                            setDialogOpen(false);
                            
                            onConfirm()
                        }}
                    >
                        Да
                    </Button>
                </DialogActions>
            </Dialog>
        </>
    )
}
