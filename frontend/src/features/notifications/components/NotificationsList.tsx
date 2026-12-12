"use client"

import { useEffect } from "react"
import { Box, Button, Checkbox, CircularProgress, Typography } from "@mui/material"
import DateList from "@/components/date-list/DateList"
import DateListGroup from "@/components/date-list/DateListGroup"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import {
    loadNotifications,
    NotificationView,
    selectIsAllNotificationsSelected,
    selectNotificationsDeleting,
    selectNotificationsReading,
    selectNotificationsView,
    selectSelectedNotificationIDs,
    setNotificationSelected
} from "../states/slice"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import NotificationItem from "./NotificationItem"
import type Notification from "@/features/notifications/types/notification.type"
import InfiniteScroll from "react-infinite-scroll-component"

export default function NotificationsList({ view = "page" }: { view?: NotificationView }) {
    const dispatch = useAppDispatch()
    const list = useAppSelector(state => selectNotificationsView(state, view))
    const allSelected = useAppSelector(selectIsAllNotificationsSelected)
    const selectedIDs = useAppSelector(selectSelectedNotificationIDs)
    const reading = useAppSelector(selectNotificationsReading)
    const deleting = useAppSelector(selectNotificationsDeleting)
    const profile = useAppSelector(selectAuthProfile)
    const profileID = profile?.id

    useEffect(() => {
        dispatch(loadNotifications({ view }))
    }, [dispatch, view, profileID])

    const entries = list.items
    const loader = (
        <Box
            sx={{
                display: "flex",
                justifyContent: "center",
                py: 3
            }}
        >
            <CircularProgress
                aria-label="Загрузка уведомлений"
                size={24}
            />
        </Box>
    )
    const groups = new Map<string, Notification[]>()

    for (const entry of entries) {
        const date = entry.created_at.split("T")[0]
        groups.set(date, [...(groups.get(date) ?? []), entry])
    }

    const items = view === "menu" ? entries.map(entry => (
        <NotificationItem
            key={entry.id}
            notification={entry}
        />
    )) : (
        <DateList>
            {Array.from(groups, ([date, entries]) => (
                <DateListGroup
                    key={date}
                    date={date}
                >
                    {entries.map(entry => (
                        <NotificationItem
                            key={entry.id}
                            notification={entry}
                            endAdornment={
                                <Checkbox
                                    checked={allSelected || selectedIDs.includes(entry.id)}
                                    disabled={deleting || reading}
                                    slotProps={{
                                        input: {
                                            "aria-label": `Выбрать уведомление ${entry.id}`
                                        }
                                    }}
                                    onChange={(_event, selected) => dispatch(setNotificationSelected({ id: entry.id, selected }))}
                                />
                            }
                        />
                    ))}
                </DateListGroup>
            ))}
        </DateList>
    )

    return (
        <>
            {view === "page" ? (
                <InfiniteScroll
                    dataLength={entries.length}
                    hasChildren={entries.length > 0}
                    hasMore={list.page > 0 && list.page * 20 < list.total && !list.error && !reading && !deleting}
                    next={() => dispatch(loadNotifications({ view, page: list.page + 1 }))}
                    loader={loader}
                    style={{ overflow: "hidden" }}
                >
                    {items}
                </InfiniteScroll>
            ) : items}
            {(reading || deleting || (list.loading && (view === "menu" || list.requestedPage === 1))) && loader}
            {list.error && (
                <Box
                    sx={{
                        textAlign: "center",
                        p: 2
                    }}
                >
                    <Typography color="error">
                        Не удалось загрузить уведомления.
                    </Typography>
                    <Button
                        onClick={() => dispatch(loadNotifications({ view, page: list.requestedPage }))}
                    >
                        Повторить загрузку
                    </Button>
                </Box>
            )}
            {!list.loading && !reading && !deleting && !list.error && !entries.length && (
                <Typography
                    color="textSecondary"
                    sx={{
                        textAlign: "center",
                        p: 3
                    }}
                >
                    У вас пока нет уведомлений.
                </Typography>
            )}
        </>
    )
}
