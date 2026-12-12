"use client"

import { Box, Button, Checkbox, FormControlLabel } from "@mui/material"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import {
    deleteNotifications,
    selectDeleteNotificationsDisabled,
    selectIsAllNotificationsSelected,
    selectNotificationsDeleting,
    selectNotificationsPageItems,
    selectNotificationsReading,
    setAllNotificationsSelected
} from "../states/slice"

export default function NotificationsOptions() {
    const dispatch = useAppDispatch()
    const allSelected = useAppSelector(selectIsAllNotificationsSelected)
    const deleting = useAppSelector(selectNotificationsDeleting)
    const reading = useAppSelector(selectNotificationsReading)
    const items = useAppSelector(selectNotificationsPageItems)
    const deleteDisabled = useAppSelector(selectDeleteNotificationsDisabled)

    return (
        <Box
            sx={{
                display: "flex",
                alignItems: "center",
                justifyContent: "end"
            }}
        >
            <FormControlLabel
                control={
                    <Checkbox
                        checked={allSelected}
                        disabled={deleting || reading || !items.length}
                        onChange={(_event, checked) => dispatch(setAllNotificationsSelected(checked))}
                    />
                }
                label="Выбрать все"
            />
            <Button
                variant="contained"
                disabled={deleteDisabled}
                loading={deleting}
                onClick={() => dispatch(deleteNotifications())}
            >
                Удалить
            </Button>
        </Box>
    )
}
