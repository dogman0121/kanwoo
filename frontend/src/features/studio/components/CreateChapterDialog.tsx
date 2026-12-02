import { Button, Dialog, DialogActions, DialogContent, DialogTitle } from "@mui/material"
import { useWatch } from "react-hook-form"
import CreateChapterForm, { ChapterCreateFormSchema, useCreateForm } from "../forms/CreateChapterForm"
import { useChapterUploads, type ChapterUploadStatus } from "../hooks/useChapterUploads"

export default function CreateChapterDialog({
    open,
    onSubmit,
    onClose,
    translationID,
}: {
    open: boolean,
    translationID: number,
    onSubmit: (form: ChapterCreateFormSchema, uploads: Record<string, ChapterUploadStatus>) => Promise<boolean>,
    onClose: () => void,
}) {
    const methods = useCreateForm({translationID})
    const {isSubmitting, isValid, isLoading} = methods.formState

    const pages = useWatch({control: methods.control, name: "pages"})

    const uploads = useChapterUploads(pages)

    const submit = (data: ChapterCreateFormSchema) => {
        if (!uploads.ready) return Promise.resolve(false)
        return onSubmit(data, uploads.statuses)
    }

    return (
        <Dialog
            open={open}
            onClose={isSubmitting ? undefined : onClose}
            fullWidth
            maxWidth="md"
            sx={{
                "& .MuiDialog-paper": {
                    width: "100%"
                }
            }}
        >
            <DialogTitle>Создание главы</DialogTitle>
            <DialogContent>
                {!isLoading && (
                    <CreateChapterForm 
                        onSubmit={submit}
                        methods={methods} 
                        uploads={uploads} 
                    />
                )}
            </DialogContent>
            <DialogActions>
                <Button variant="outlined" onClick={onClose} disabled={isSubmitting}>Отмена</Button>
                <Button
                    variant="contained"
                    type="submit"
                    form="chapter-info"
                    loading={isSubmitting}
                    disabled={isLoading || !isValid || !uploads.ready}
                >
                    Отправить
                </Button>
            </DialogActions>
        </Dialog>
    )
}
