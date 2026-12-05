import Link from "next/link"
import ReplyRoundedIcon from "@mui/icons-material/ReplyRounded"
import AdminMangaModerationStatus from "@/types/admin/manga/moderationStatus"
import { useRef, useState, type ReactNode } from "react"
import { Box, Breadcrumbs, Chip, Grid, GridProps, IconButton, Tooltip, Typography, useTheme } from "@mui/material"
import Poster from "@/features/manga/components/ui/Poster"
import { routes } from "@/constants/routes/main.routes"
import AdminManga from "@/types/admin/manga/manga"
import { useAppDispatch } from "@/lib/state/hooks"
import { loadMangaList, moderateManga } from "../states/manga.slice"
import { AdminAccordion, AdminAccordionActions, AdminAccordionDetails, AdminAccordionSummary } from "./Accordion"
import { ModerationStatusTypeEnum } from "../types/manga-moderation-status"
import ModerationActions from "./ModerationActions"
import ProfileWidget from "./ProfileWidget"

const compileColor = (moderation_status: AdminMangaModerationStatus | null) => {
    if (!moderation_status)
        return 

    switch(moderation_status.status_type.id) {
        case(ModerationStatusTypeEnum.APPROVED):
            return "success"

        case(ModerationStatusTypeEnum.REJECTED):
            return "error"

        case(ModerationStatusTypeEnum.WAITING):
            return "warning"
    }
}

function MangaCardShortData({manga}: {manga: AdminManga}) {
    return (
        <Grid
            container
            columns={7}
            spacing={2}
            sx={{
                width: "100%",
                alignItems: "center"
            }}
        >
            <Grid
                size={3}
                spacing={2}
            >
                <Box
                    sx={{
                        display: "flex",
                        alignItems: "center",
                        flexDirection: "row",
                        gap: 4
                    }}
                >
                    <Poster 
                        src={manga.poster?.medium}
                        width="75px"
                    />
                    <Typography>
                        {manga.name}
                    </Typography>
                </Box>
            </Grid>
            <Grid
                size={1}
            >
                <Typography>
                    {manga.privacy?.name || "нет"}
                </Typography>
            </Grid>
            <Grid
                size={1}
            >
                <Typography>
                    {new Date(manga.created_at).toLocaleDateString("ru-RU")}
                </Typography>
            </Grid>
            <Grid
                size={1}
            >
                <Typography
                    color={compileColor(manga.moderation_status)}
                >
                    {manga.moderation_status?.status_type.name || "нет"}
                </Typography>
            </Grid>
            <Grid
                size={1}
            >
                <ProfileWidget 
                    profile={manga.author}
                />
            </Grid>
        </Grid>
    )
}

function MangaCardField({title, size, children}: {
    title: string
    size: GridProps["size"]
    children: ReactNode
}) {
    return (
        <Grid size={size}>
            <Typography sx={{fontWeight: 600}}>{title}</Typography>
            {children}
        </Grid>
    )
}

function MangaCardImage({src, alt}: {src?: string; alt: string}) {
    return src ? (
        <Box component="img" src={src} alt={alt}
            sx={{maxWidth: "100%", borderRadius: "12px", mt: "5px"}}
        />
    ) : <Typography>нет</Typography>
}

function MangaCardFullData({manga}: {manga: AdminManga}) {
    return (
        <Grid
            container
            columns={12}
            spacing={3}
        >
            <MangaCardField title="Название" size={3}>
                <Typography>{manga.name}</Typography>
            </MangaCardField>
            <MangaCardField title="Тег" size={3}>
                <Typography>{manga.slug}</Typography>
            </MangaCardField>
            <MangaCardField title="Другие названия" size={3}>
                <Box>
                    {manga.name_translations.length > 0 ? 
                        <Breadcrumbs sx={{mt: 1}}>
                            {manga.name_translations.map(name => (
                                <Typography 
                                    key={`${name.lang?.id}-${name.name}`}
                                >
                                    {name.name}
                                </Typography>
                            ))}
                        </Breadcrumbs>
                        :
                        <Typography>Нет</Typography>    
                    }
                </Box>
            </MangaCardField>
            <MangaCardField title="Приватность" size={3}>
                <Typography>{manga.privacy?.name || "нет"}</Typography>
            </MangaCardField>
            <MangaCardField title="Описание" size={12}>
                <Typography sx={{whiteSpace: "pre-wrap"}}>{manga.description || "нет"}</Typography>
            </MangaCardField>
            <MangaCardField title="Тип" size={3}>
                <Typography>{manga.type?.name || "нет"}</Typography>
            </MangaCardField>
            <MangaCardField title="Статус" size={3}>
                <Typography>{manga.status?.name || "нет"}</Typography>
            </MangaCardField>
            <MangaCardField title="Возрастное ограничение" size={3}>
                <Typography>{manga.adult?.name || "нет"}</Typography>
            </MangaCardField>
            <MangaCardField title="Год создания" size={3}>
                <Typography>{manga.year}</Typography>
            </MangaCardField>
            <MangaCardField title="Жанры" size={12}>
                {manga.genres.length > 0 ?
                    <Box
                        sx={{
                            mt: "5px",
                            display: "flex",
                            flexWrap: "wrap",
                            gap: "10px"
                        }}
                    >
                        {manga.genres.map(g => (
                            <Chip
                                key={`admin_manga_${manga.id}_genre_${g.id}`}
                                label={g.name}
                            />
                        ))}
                    </Box>
                    :
                    <Typography>нет</Typography>
                }
            </MangaCardField>
            <MangaCardField title="Постер" size={2}>
                {manga.poster ?
                    <Poster 
                        src={manga.poster.medium}
                        style={{
                            marginTop: "5px",
                        }}
                    />
                    :
                    <Typography>нет</Typography>
                }
            </MangaCardField>
            <MangaCardField title="Задний фон" size={5}>
                <MangaCardImage src={manga.background} alt="Задний фон" />
            </MangaCardField>
            <MangaCardField title="Промо лого" size={3}>
                <MangaCardImage src={manga.promo_logo} alt="Промо лого" />
            </MangaCardField>
            <MangaCardField title="Промо название" size={3}>
                <MangaCardImage src={manga.promo_name} alt="Промо название" />
            </MangaCardField>
            <MangaCardField title="Промо задний фон" size={6}>
                <MangaCardImage src={manga.promo_background} alt="Промо задний фон" />
            </MangaCardField>
        </Grid>
    )
}

function ModerationStatusGrid({sx, ...props}: GridProps) {
    return (
        <Grid
            container
            columns={8}
            spacing={3}
            sx={{
                alignItems: "center",
                ...sx
            }}
            {...props}
        />
    )
}

function MangaModerationStatusHistory({history}: {history: AdminManga["moderation_history"]}) {
    const theme = useTheme()

    return (
         <Box
            sx={{
                mt: "20px",
            }}
        >
            <Typography sx={{fontWeight: 600}}>История модерации</Typography>
            <ModerationStatusGrid>
                <Grid size={2}><Typography variant="caption">Дата</Typography></Grid>
                <Grid size={1}><Typography variant="caption">Статус</Typography></Grid>
                <Grid size={1}><Typography variant="caption">Автор</Typography></Grid>
                <Grid size={4}><Typography variant="caption">Сообщение</Typography></Grid>
            </ModerationStatusGrid>
            {history.length > 0 ? 
                <Box
                    sx={{
                        mt: theme.spacing(1),
                        display: "flex",
                        flexDirection: "column",
                        gap: theme.spacing(3)
                    }}
                >
                    {history.map(status => (
                        <ModerationStatusGrid
                            key={`moderation_status_${status.id}`}
                        >
                            <Grid
                                size={2}
                            >
                                <Typography>
                                    {new Date(status.created_at).toLocaleString("ru-RU")}
                                </Typography>
                            </Grid>
                            <Grid
                                size={1}
                            >
                                <Typography
                                    color={compileColor(status)}
                                >
                                    {status.status_type.name}
                                </Typography>
                            </Grid>
                            <Grid
                                size={1}
                            >
                                <ProfileWidget 
                                    profile={status.creator}
                                />
                            </Grid>
                            <Grid
                                size={4}
                            >
                                {status.message ?
                                    <Typography>
                                        {status.message}
                                    </Typography>
                                    :
                                    <Typography>
                                        нет
                                    </Typography>
                                }
                            </Grid>
                        </ModerationStatusGrid>
                    ))}
                </Box>
                :
                <Typography
                    sx={{
                        py: theme.spacing(2),
                    }}
                >
                    История пуста
                </Typography>
            }
        </Box>
    )
}

function MangaCardActions({
    manga,
    onApprove,
    onReject,
    onWaiting
}: {
    manga: AdminManga
    onApprove: (message?: string) => void,
    onReject: (message?: string) => void,
    onWaiting: (message?: string) => void
}) {
    return (
        <Box
            sx={{
                alignItems: "center",
                width: "100%",
                display: "flex",
                justifyContent: "space-between",
                pl: 3
            }}
        >
            <Box
                sx={{
                    display: "flex",
                    flexDirection: "row",
                    gap: 3,
                    alignItems: "center"
                }}
            >
                <Typography>Создано:</Typography>
                <ProfileWidget profile={manga.creator}/>
            </Box>
            <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Tooltip title="Перейти к манге">
                    <IconButton
                        component={Link}
                        href={`${routes.admin.manga.index}/${encodeURIComponent(manga.slug)}`}
                        size="small"
                        color="inherit"
                        sx={{ flexShrink: 0 }}
                    >
                        <ReplyRoundedIcon />
                    </IconButton>
                </Tooltip>
                <ModerationActions
                    value={manga.moderation_status?.status_type.id ?? ModerationStatusTypeEnum.WAITING}
                    onApprove={onApprove}
                    onReject={onReject}
                    onWaiting={onWaiting}
                />
            </Box>
        </Box>
    )
}

export default function MangaCard({manga}: {manga: AdminManga}) {
    const dispatch = useAppDispatch()
    const [accordionExpanded, setAccordionExpanded] = useState(false)
    const moderationInProgress = useRef(false)

    async function updateModeration(status: ModerationStatusTypeEnum, message = "") {
        if (moderationInProgress.current) return
        moderationInProgress.current = true

        try {
            const result = await dispatch(moderateManga({slug: manga.slug, status, message}))
            if (moderateManga.fulfilled.match(result)) {
                setAccordionExpanded(false)
                await dispatch(loadMangaList())
            }
        } finally {
            moderationInProgress.current = false
        }
    }

    return (
        <AdminAccordion
            expanded={accordionExpanded}
            onChange={(_event, expanded) => setAccordionExpanded(expanded)}
            slotProps={{transition: {unmountOnExit: true}}}
        >
            <AdminAccordionSummary>
                <MangaCardShortData manga={manga} />
            </AdminAccordionSummary>
            <AdminAccordionDetails>
                <MangaCardFullData manga={manga} />
                <MangaModerationStatusHistory history={manga.moderation_history ?? []} />
            </AdminAccordionDetails>
            <AdminAccordionActions>
                <MangaCardActions
                    manga={manga}
                    onApprove={message => updateModeration(ModerationStatusTypeEnum.APPROVED, message)}
                    onReject={message => updateModeration(ModerationStatusTypeEnum.REJECTED, message)}
                    onWaiting={message => updateModeration(ModerationStatusTypeEnum.WAITING, message)}
                />
            </AdminAccordionActions>
        </AdminAccordion>
    )
}
