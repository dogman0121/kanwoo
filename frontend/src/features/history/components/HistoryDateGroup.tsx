"use client"

import DateListGroup from "@/components/date-list/DateListGroup"
import { selectDateHistory } from "@/features/progress/states/auth-profile-history-page/slice"
import { useAppSelector } from "@/lib/state/hooks"
import ProgressItem from "./ProgressItem"

export default function HistoryDateGroup({ date }: { date: string }) {
    const entries = useAppSelector(state => selectDateHistory(state, date))
    return (
        <DateListGroup date={date} allowHide={false}>
            {entries.map(entry => <ProgressItem key={entry.progress.id} {...entry} />)}
        </DateListGroup>
    )
}
