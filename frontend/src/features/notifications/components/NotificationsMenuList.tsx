"use client"

import { useEffect } from "react"
import { Typography } from "@mui/material"
import LoadingBox from "@/components/loading/LoadingBox"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import {
    loadMenuNotifications,
    selectMenuNotifications,
    selectNotificationsDeleting,
    selectNotificationsReading,
} from "../states/slice"
import NotificationMenuItem from "./NotificationMenuItem"

export default function NotificationsMenuList() {
    const dispatch = useAppDispatch()
    const list = useAppSelector(selectMenuNotifications)
    const profileID = useAppSelector(selectAuthProfile)?.id
    const reading = useAppSelector(selectNotificationsReading)
    const deleting = useAppSelector(selectNotificationsDeleting)
    const loading = list.loading || ((reading || deleting) && list.items.length === 0)

    useEffect(() => {
        if (profileID != null) dispatch(loadMenuNotifications())
    }, [dispatch, profileID])

    return (
        <LoadingBox
            loading={loading}
            error={list.error && !loading}
            errorMessage="Не удалось загрузить уведомления."
            onRetry={() => dispatch(loadMenuNotifications())}
        >
            {list.items.length > 0 ? (
                list.items.map(notification => <NotificationMenuItem key={notification.id} notification={notification} />)
            ) : (
                <Typography color="textSecondary" sx={{ textAlign: "center", p: 3 }}>
                    У вас пока нет уведомлений.
                </Typography>
            )}
        </LoadingBox>
    )
}
