"use client"

import { IconButton, Tooltip } from "@mui/material"
import MarkEmailReadIcon from "@mui/icons-material/MarkEmailRead"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { selectUnredNotificationsCount } from "@/features/auth/states/auth-profile/auth-profile.slice"
import {
    readAllNotifications,
    selectNotificationsDeleting,
    selectNotificationsReading
} from "../states/slice"

export default function ReadAllNotificationsButton() {
    const dispatch = useAppDispatch()
    const reading = useAppSelector(selectNotificationsReading)
    const deleting = useAppSelector(selectNotificationsDeleting)
    const count = useAppSelector(selectUnredNotificationsCount) ?? 0

    return (
        <Tooltip title="Прочитать все">
            <IconButton
                size="small"
                loading={reading || deleting}
                disabled={reading || deleting || count === 0}
                onClick={() => dispatch(readAllNotifications())}
            >
                <MarkEmailReadIcon 
                    fontSize="small"
                />
            </IconButton>
        </Tooltip>
    )
}
