"use client"

import { Checkbox, Typography } from "@mui/material"
import InfiniteScroll from "react-infinite-scroll-component"
import DateList from "@/components/date-list/DateList"
import DateListGroup from "@/components/date-list/DateListGroup"
import LoadingBox from "@/components/loading/LoadingBox"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import {
    loadPageNotifications,
    selectIsAllNotificationsSelected,
    selectNotificationsDeleting,
    selectNotificationsReading,
    selectPageNotifications,
    selectSelectedNotificationIDs,
    setNotificationSelected,
} from "../states/slice"
import type Notification from "../types/notification.type"
import NotificationItem from "./NotificationItem"

export default function NotificationsPageList() {
    const dispatch = useAppDispatch()
    const list = useAppSelector(selectPageNotifications)
    const reading = useAppSelector(selectNotificationsReading)
    const deleting = useAppSelector(selectNotificationsDeleting)
    const mutating = reading || deleting
    const allSelected = useAppSelector(selectIsAllNotificationsSelected)
    const selectedIDs = useAppSelector(selectSelectedNotificationIDs)
    const groups = new Map<string, Notification[]>()

    for (const notification of list.items) {
        const date = notification.created_at.split("T")[0]
        groups.set(date, [...(groups.get(date) ?? []), notification])
    }

    return (
        <InfiniteScroll
            dataLength={list.items.length}
            hasChildren={list.items.length > 0}
            hasMore={list.page > 0 && list.page * 20 < list.total && !list.error && !mutating}
            next={() => dispatch(loadPageNotifications(list.page + 1))}
            loader={<LoadingBox loading />}
            style={{ overflow: "hidden" }}
        >
            <LoadingBox
                loading={(mutating && list.items.length === 0) || (list.loading && list.requestedPage === 1)}
                error={list.error && !list.loading && !mutating}
                errorMessage="Не удалось загрузить уведомления."
                onRetry={() => dispatch(loadPageNotifications(list.requestedPage))}
            >
                {list.items.length > 0 ? (
                    <DateList>
                        {Array.from(groups, ([date, notifications]) => (
                            <DateListGroup key={date} date={date} allowHide={false}>
                                {notifications.map(notification => (
                                    <NotificationItem
                                        key={notification.id}
                                        notification={notification}
                                        endAdornment={
                                            <Checkbox
                                                checked={allSelected || selectedIDs.includes(notification.id)}
                                                disabled={mutating}
                                                slotProps={{ input: { "aria-label": `Выбрать уведомление ${notification.id}` } }}
                                                onChange={(_event, selected) => dispatch(setNotificationSelected({ id: notification.id, selected }))}
                                            />
                                        }
                                    />
                                ))}
                            </DateListGroup>
                        ))}
                    </DateList>
                ) : (
                    <Typography color="textSecondary" sx={{ textAlign: "center", p: 3 }}>
                        У вас пока нет уведомлений.
                    </Typography>
                )}
            </LoadingBox>
        </InfiniteScroll>
    )
}
