"use client"

import { Stack } from "@mui/material"
import type { ReactNode } from "react"
import InfiniteScroll from "react-infinite-scroll-component"
import LoadingBox from "@/components/loading/LoadingBox"

interface PostsListProps {
    children: ReactNode,
    loading: boolean,
    error: boolean,
    hasMore: boolean,
    dataLength: number,
    onLoadMore: () => void,
    onRetry: () => void,
}

export default function PostsList({ children, loading, error, hasMore, dataLength, onLoadMore, onRetry }: PostsListProps) {
    const canLoadMore = hasMore && dataLength > 0 && !loading && !error
    return (
        <InfiniteScroll
            dataLength={dataLength}
            hasChildren={dataLength > 0}
            hasMore={canLoadMore}
            next={() => { if (canLoadMore) onLoadMore() }}
            loader={null}
            style={{ overflow: "visible" }}
        >
            <Stack spacing={2}>
                {dataLength > 0 && children}
                <LoadingBox loading={loading} error={error && !loading} onRetry={onRetry}>
                    {dataLength === 0 && children}
                </LoadingBox>
            </Stack>
        </InfiniteScroll>
    )
}
