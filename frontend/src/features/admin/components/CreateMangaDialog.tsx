"use client"

import { useId } from "react"
import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material"
import CreateMangaForm, { useCreateMangaForm } from "../forms/CreateMangaForm"

export default function CreateMangaDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
    const formId = useId()
    const form = useCreateMangaForm()
    const { isSubmitting, isValid } = form

    return (
        <Dialog
            open={open}
            onClose={isSubmitting ? undefined : onClose}
            fullWidth
            sx={{
                "& .MuiDialog-paper": {
                    width: "800px", maxWidth: "none"
                }
            }}
        >
            <DialogTitle>Создать мангу</DialogTitle>
            <DialogContent>
                <CreateMangaForm id={formId} {...form} />
            </DialogContent>
            <DialogActions>
                <Button variant="outlined" onClick={onClose} disabled={isSubmitting}>
                    Отмена
                </Button>
                <Button
                    variant="contained"
                    type="submit"
                    form={formId}
                    loading={isSubmitting}
                    disabled={!isValid}
                >
                    Создать
                </Button>
            </DialogActions>
        </Dialog>
    )
}
