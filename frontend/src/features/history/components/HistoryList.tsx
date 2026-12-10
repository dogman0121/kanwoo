"use client"

import DateList from "@/components/date-list/DateList"
import { initializeHistoryPage, loadHistory, selectCursor, selectHasMore, selectDates, selectHistoryLoadError, selectHistoryLoading, selectProgressesIDs } from "@/features/progress/states/auth-profile-history-page/slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { Box, Button, CircularProgress, Typography } from "@mui/material"
import InfiniteScroll from "react-infinite-scroll-component"
import { useEffect } from "react"
import HistoryDateGroup from "./HistoryDateGroup"

export default function HistoryList() {
    const dispatch = useAppDispatch()
    const dates = useAppSelector(selectDates)
    const ids = useAppSelector(selectProgressesIDs)
    const hasMore = useAppSelector(selectHasMore)
    const cursor = useAppSelector(selectCursor)
    const loading = useAppSelector(selectHistoryLoading)
    const failed = useAppSelector(selectHistoryLoadError)

    useEffect(() => {
        dispatch(initializeHistoryPage())
        dispatch(loadHistory())
        return () => { dispatch(initializeHistoryPage()) }
    }, [dispatch])

    // Continue pagination when deleting the last loaded entries.
    useEffect(() => {
        if (!ids.length && hasMore && !failed) dispatch(loadHistory(cursor))
    }, [dispatch, ids.length, hasMore, failed, cursor])

    const loader = <Box sx={{ display: "flex", justifyContent: "center", py: 4 }}>
        <CircularProgress aria-label="Загрузка истории" />
    </Box>

    return (
        <>
            <InfiniteScroll dataLength={ids.length} hasMore={hasMore && !failed}
                next={() => dispatch(loadHistory(cursor))} loader={loader} style={{ overflow: "hidden" }}>
                <DateList>
                    {dates.map(date => <HistoryDateGroup key={date} date={date} />)}
                </DateList>
            </InfiniteScroll>
            {loading && !ids.length && loader}
            {failed && <Box sx={{ display: "flex", justifyContent: "center", py: 2 }}>
                <Button onClick={() => dispatch(loadHistory(cursor))}>Повторить загрузку</Button>
            </Box>}
            {!loading && !failed && !hasMore && !ids.length &&
                <Typography color="textSecondary" sx={{ textAlign: "center", py: 4 }}>У вас нет истории чтения.</Typography>}
        </>
    )
}
