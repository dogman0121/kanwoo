"use client"

import { useId } from "react"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { selectInfoModalOpen, selectProfile } from "@/lib/state/features/profile-page/page/selectors"
import { setInfoModalOpen } from "@/lib/state/features/profile-page/page/slice"
import { Box, Dialog, DialogContent, DialogTitle, Divider, IconButton, Link, Stack, Typography } from "@mui/material"
import CreateRoundedIcon from "@mui/icons-material/CreateRounded"
import GroupRoundedIcon from "@mui/icons-material/GroupRounded"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import LinkImage from "./LinkImage"

export default function ProfileInfoModal() {
    const dispatch = useAppDispatch()
    const open = useAppSelector(selectInfoModalOpen)
    const profile = useAppSelector(selectProfile)
    const titleId = useId()
    const handleClose = () => dispatch(setInfoModalOpen(false))

    if (!profile) return null

    return (
        <Dialog
            open={open}
            onClose={handleClose}
            aria-labelledby={titleId}
            scroll="paper"
            sx={{
                "& .MuiDialog-paper": {
                    width: "480px"
                }
            }}
        >
            <DialogTitle 
                id={titleId}
                sx={{
                    display: "flex",
                    flexDirection: "row",
                    justifyContent: "space-between"
                }}
            >
                Информация
                <IconButton 
                    aria-label="Закрыть информацию профиля" 
                    onClick={handleClose} 
                    sx={{ 
                        flexShrink: 0 
                    }}
                >
                    <CloseRoundedIcon />
                </IconButton>
            </DialogTitle>
            <DialogContent>
                <Box sx={{ display: "flex", flexDirection: "column", gap: 3, overflowWrap: "anywhere" }}>
                    <Stack direction="column" spacing={3}>
                        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                            <Typography variant="h4" component="h3">Название</Typography>
                            <Typography>{profile.name}</Typography>
                        </Box>
                        <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                            <Typography variant="h4" component="h3">Описание</Typography>
                            <Typography sx={{ whiteSpace: "pre-wrap" }}>
                                {profile.about || "Нет описания"}
                            </Typography>
                        </Box>
                        {profile.links.length > 0 && (
                            <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
                                <Typography variant="h4" component="h3">Ссылки</Typography>
                                {profile.links.map(link => (
                                    <Box key={`profile_page_info_link_${link.name}`} sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}>
                                        <LinkImage link={link.link} alt="" width={20} height={20} style={{ flexShrink: 0 }} />
                                        <Box sx={{ minWidth: 0 }}>
                                            <Typography sx={{ fontWeight: 600 }}>{link.name}</Typography>
                                            <Link href={link.link}>{link.link}</Link>
                                        </Box>
                                    </Box>
                                ))}
                            </Box>
                        )}
                    </Stack>
                    <Divider />
                    <Typography variant="h4" component="h3">Доп. информация</Typography>
                    <Stack direction="column" spacing={1}>
                        
                        <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
                            <GroupRoundedIcon fontSize="small" sx={{ flexShrink: 0 }} />
                            <Typography>Подписчики: {profile.subscribers_count}</Typography>
                        </Box>
                        <Box sx={{ display: "flex", gap: 2, alignItems: "center" }}>
                            <CreateRoundedIcon fontSize="small" sx={{ flexShrink: 0 }} />
                            <Typography>Дата создания: {new Date(profile.created_at).toLocaleDateString()}</Typography>
                        </Box>
                    </Stack>
                </Box>
            </DialogContent>
        </Dialog>
    )
}
