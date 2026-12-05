"use client"

import { useEffect, useId } from "react"
import Link from "next/link"
import { Alert, Breadcrumbs, Button, CircularProgress, Link as MuiLink, Typography } from "@mui/material"
import { EditPageHeader, EditPageNavbar, EditPageTitle } from "@/components/edit/EditHeader"
import EditPageContainer from "@/components/edit/EditPageContainer"
import { routes } from "@/constants/routes/main.routes"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import type AdminManga from "@/types/admin/manga/manga"
import CreateMangaForm, { useCreateMangaForm } from "../forms/CreateMangaForm"
import { loadManga, selectAdminMangaDetail } from "../states/manga.slice"

function MangaEditor({ manga }: { manga: AdminManga }) {
    const formId = useId()
    const form = useCreateMangaForm(manga)

    return (
        <>
            <EditPageNavbar>
                <Button component={Link} href={routes.admin.manga.index} variant="outlined" disabled={form.isSubmitting}>
                    Отмена
                </Button>
                <Button
                    type="submit"
                    form={formId}
                    variant="contained"
                    loading={form.isSubmitting}
                    disabled={!(form.isValid && form.isDirty)}
                >
                    Сохранить
                </Button>
            </EditPageNavbar>
            <EditPageContainer sx={{ py: 3 }}>
                <CreateMangaForm id={formId} {...form} />
            </EditPageContainer>
        </>
    )
}

export default function EditMangaPage({ slug }: { slug: string }) {
    const dispatch = useAppDispatch()
    const { entity, failed } = useAppSelector(selectAdminMangaDetail)

    useEffect(() => {
        void dispatch(loadManga(slug))
    }, [dispatch, slug])

    const manga = entity?.data.slug === slug ? entity.data : undefined
    const title = manga?.name ?? slug

    return (
        <>
            <EditPageHeader>
                <Breadcrumbs aria-label="Навигация по манге" sx={{ mb: 1, overflowWrap: "anywhere" }}>
                    <MuiLink component={Link} href={routes.admin.manga.index} color="inherit" underline="hover">
                        Манга
                    </MuiLink>
                    <Typography aria-current="page" color="text.primary">{title}</Typography>
                </Breadcrumbs>
                <EditPageTitle sx={{ overflowWrap: "anywhere" }}>{title}</EditPageTitle>
            </EditPageHeader>
            {manga ? <MangaEditor key={slug} manga={manga} /> : (
                <EditPageContainer sx={{ py: 3 }}>
                    {failed ? (
                        <Alert severity="error">Не удалось загрузить мангу</Alert>
                    ) : <CircularProgress aria-label="Загрузка манги" />}
                </EditPageContainer>
            )}
        </>
    )
}
