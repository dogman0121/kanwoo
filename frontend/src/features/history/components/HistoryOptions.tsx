"use client"

import { deleteHistory, selectDeleteDisabled, selectHistoryDeleting, selectIsAllSelected, selectProgressesIDs, setAllSelected } from "@/features/progress/states/auth-profile-history-page/slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { Box, Button, Checkbox, FormControlLabel, Typography } from "@mui/material"

export default function HistoryOptions() {
    const dispatch = useAppDispatch()
    const allSelected = useAppSelector(selectIsAllSelected)
    const deleteDisabled = useAppSelector(selectDeleteDisabled)
    const deleting = useAppSelector(selectHistoryDeleting)
    const ids = useAppSelector(selectProgressesIDs)

    return (
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "end" }}>
            <FormControlLabel
                control={<Checkbox checked={allSelected} disabled={deleting || !ids.length}
                    onChange={(_event, checked) => dispatch(setAllSelected(checked))} />}
                label="Выбрать все"
            />
            <Button 
                variant="contained" 
                disabled={deleteDisabled} 
                loading={deleting}
                onClick={() => dispatch(deleteHistory())}
            >
                Удалить
            </Button>
        </Box>
    )
}
