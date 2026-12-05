"use client"

import { useEffect, useState } from "react"
import { Button, CircularProgress, Divider, Grid, Stack, Typography } from "@mui/material"
import InfiniteScroll from "react-infinite-scroll-component"
import AddRoundedIcon from "@mui/icons-material/AddRounded"
import EditPageContainer from "@/components/edit/EditPageContainer"
import { EditPageHeader, EditPageNavbar, EditPageTitle } from "@/components/edit/EditHeader"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import ModerationFiltersGroup from "../components/ModerationFiltersGroup"
import SearchInput from "../components/SearchInput"
import CreateMangaDialog from "../components/CreateMangaDialog"
import { hasMoreManga, loadMangaList, loadNextMangaPage, selectAdminMangaList, selectCreateMangaDialogOpen, setCreateMangaDialogOpen } from "../states/manga.slice"
import MangaCard from "../components/MangaCard"

export default function MangaPage() {
    const dispatch = useAppDispatch()
    const { filters, entity, loading, failed } = useAppSelector(selectAdminMangaList)
    const items = entity?.data
    const pagination = entity?.pagination
    const dialogOpen = useAppSelector(selectCreateMangaDialogOpen)
    const [search, setSearch] = useState(filters.term)

    useEffect(() => {
        void dispatch(loadMangaList())
    }, [dispatch])

    useEffect(() => {
        if (search === filters.term) return

        const timer = setTimeout(() => {
            void dispatch(loadMangaList({ ...filters, term: search, page: 1 }))
        }, 300)

        return () => clearTimeout(timer)
    }, [dispatch, filters, search])

    return (
        <>
            <EditPageHeader>
                <EditPageTitle>Манга</EditPageTitle>
            </EditPageHeader>
            <EditPageNavbar>
                <Button 
                    variant="contained" 
                    startIcon={<AddRoundedIcon />} 
                    onClick={() => dispatch(setCreateMangaDialogOpen(true))}
                >
                    Создать
                </Button>
            </EditPageNavbar>
            <SearchInput value={search} onChange={event => setSearch(event.target.value)} inputProps={{ "aria-label": "Поиск манги" }} />
            <Divider />
            <EditPageContainer sx={{ py: 1 }}>
                <ModerationFiltersGroup value={filters.moderation} onChange={moderation => {
                    void dispatch(loadMangaList({ term: search, page: 1, moderation }))
                }} />
            </EditPageContainer>
            <Divider />
            <EditPageContainer sx={{ py: 1, display: { xs: "none", md: "block" } }}>
                <Grid container columns={7} spacing={2} sx={{ pl: 3, pr: "calc(24px + 24px)" }}>
                    <Grid size={3}><Typography variant="caption">Название</Typography></Grid>
                    <Grid size={1}><Typography variant="caption">Приватность</Typography></Grid>
                    <Grid size={1}><Typography variant="caption">Дата создания</Typography></Grid>
                    <Grid size={1}><Typography variant="caption">Модерация</Typography></Grid>
                    <Grid size={1}><Typography variant="caption">Автор</Typography></Grid>
                </Grid>
            </EditPageContainer>
            <Divider />
            <EditPageContainer 
                sx={{ 
                    pt: 2, 
                    pb: 4 
                }}
            >
                <Typography>Найдено результатов: {pagination?.total_count || 0}</Typography>
                <InfiniteScroll
                    dataLength={items?.length ?? 0}
                    hasMore={!loading && !failed && search === filters.term && hasMoreManga(pagination)}
                    next={() => void dispatch(loadNextMangaPage())}
                    loader={null}
                    style={{ overflow: "visible" }}
                >
                    <Stack spacing={2} sx={{ mt: 3 }}>
                        {items?.length === 0 && (
                            <Typography align="center" color="textSecondary">Манга не найдена</Typography>
                        )}
                        {items?.map(manga => <MangaCard key={manga.id} manga={manga} />)}
                        {loading && <CircularProgress aria-label="Загрузка манги" sx={{ alignSelf: "center" }} />}
                        {failed && (
                            <Button onClick={() => {
                                if (pagination) void dispatch(loadNextMangaPage())
                                else void dispatch(loadMangaList())
                            }}>
                                Повторить загрузку
                            </Button>
                        )}
                    </Stack>
                </InfiniteScroll>
            </EditPageContainer>
            <CreateMangaDialog
                open={dialogOpen} 
                onClose={() => dispatch(setCreateMangaDialogOpen(false))}
            />
        </>
    )
}
