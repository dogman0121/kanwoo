"use client"

import { useEffect, useState } from "react"
import { Avatar, Button, CircularProgress, Divider, Stack, Typography } from "@mui/material"
import InfiniteScroll from "react-infinite-scroll-component"
import EditPageContainer from "@/components/edit/EditPageContainer"
import { EditPageHeader, EditPageNavbar, EditPageTitle } from "@/components/edit/EditHeader"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import type { Profile } from "@/types/profile"
import { AdminAccordion, AdminAccordionActions, AdminAccordionDetails, AdminAccordionSummary } from "../components/Accordion"
import SearchInput from "../components/SearchInput"
import ProfileFormDialog from "../components/ProfileFormDialog"
import { hasMoreProfiles, loadProfiles, selectAdminProfiles } from "../states/profiles.slice"

export default function ProfilesPage() {
    const dispatch = useAppDispatch()
    const { items, query, pagination, loading, failed } = useAppSelector(selectAdminProfiles)
    const [search, setSearch] = useState(query)
    const [dialog, setDialog] = useState<{ profile?: Profile } | null>(null)

    useEffect(() => { void dispatch(loadProfiles({ query: search })) }, [dispatch])
    useEffect(() => {
        if (search === query) return
        
        const timer = setTimeout(
            () => { 
                void dispatch(loadProfiles({ query: search })) 
            }, 300
        )
        return () => clearTimeout(timer)
    }, [dispatch, search, query])

    return (
        <>
            <EditPageHeader><EditPageTitle>Профили</EditPageTitle></EditPageHeader>
            <EditPageNavbar><Button variant="contained" onClick={() => setDialog({})}>Создать</Button></EditPageNavbar>
            <SearchInput value={search} onChange={event => setSearch(event.target.value)} inputProps={{ "aria-label": "Поиск профилей" }} />
            <Divider />
            <EditPageContainer sx={{ py: 3 }}>
                <Typography>Найдено результатов: {pagination?.total_count ?? 0}</Typography>
                <InfiniteScroll dataLength={items.length} hasMore={!loading && !failed && search === query && hasMoreProfiles(pagination)}
                    next={() => void dispatch(loadProfiles({ query, next: true }))} loader={null} style={{ overflow: "visible" }}>
                    <Stack spacing={2} sx={{ mt: 3 }}>
                        {items.map(profile => (
                            <AdminAccordion key={profile.id}>
                                <AdminAccordionSummary>
                                    <Stack direction="row" spacing={2} sx={{ minWidth: 0, alignItems: "center" }}>
                                        <Avatar src={profile.avatar} alt={profile.name} />
                                        <Stack sx={{ minWidth: 0 }}>
                                            <Typography sx={{ overflowWrap: "anywhere" }}>{profile.name}</Typography>
                                            <Typography color="textSecondary" sx={{ overflowWrap: "anywhere" }}>@{profile.slug}</Typography>
                                        </Stack>
                                    </Stack>
                                </AdminAccordionSummary>
                                <AdminAccordionDetails>
                                    <Typography>Дата создания: {new Date(profile.created_at).toLocaleDateString("ru-RU")}</Typography>
                                </AdminAccordionDetails>
                                <AdminAccordionActions><Button variant="contained" onClick={() => setDialog({ profile })}>Редактировать</Button></AdminAccordionActions>
                            </AdminAccordion>
                        ))}
                        {!loading && !failed && !items.length && <Typography>Профили не найдены</Typography>}
                        {loading && <CircularProgress aria-label="Загрузка профилей" sx={{ alignSelf: "center" }} />}
                        {failed && <Button onClick={() => void dispatch(loadProfiles({ query: search, next: !!pagination }))}>Повторить загрузку</Button>}
                    </Stack>
                </InfiniteScroll>
            </EditPageContainer>
            {dialog && <ProfileFormDialog profile={dialog.profile} onClose={() => setDialog(null)} onSaved={() => {
                setDialog(null)
                void dispatch(loadProfiles({ query: search }))
            }} />}
        </>
    )
}
