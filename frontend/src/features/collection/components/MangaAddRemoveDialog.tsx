"use client"

import { useAppDispatch, useAppSelector } from "@/lib/state/hooks";
import { Box, Button, Checkbox, CircularProgress, Dialog, DialogContent, DialogTitle, List, ListItemButton, Typography } from "@mui/material";
import AddRoundedIcon from "@mui/icons-material/AddRounded"
import PostersStack from "@/components/poster/PostersStack";
import { selectAuthProfile, selectAuthProfileCollections } from "@/features/auth/states/auth-profile";
import { Collection } from "@/types/collection/collection";
import { setAuthSnackbarOpen, setCreateCollectionDialogOpen } from "@/features/global/states/app/slice";
import { MangaEntity } from "@/features/manga/states/manga/state";
import { loadCollections, selectCollectionsLoadStatus } from "@/features/auth/states/auth-profile/collections.slice";
import { useEffect } from "react";
import { addMangaIntoCollection, removeMangaFromCollection } from "../states/lib/thunks";
import { selectMangaById } from "@/features/manga/states/manga/selectors";

interface CollectionDialogProps {
    open: boolean,
    context: {
        mangaId: number
    },
    onClose?: () => void,
}

export default function MangaAddRemoveDialog({
    open, 
    onClose, 
    context, 
}: CollectionDialogProps){
    const dispatch = useAppDispatch()

    const authProfileId = useAppSelector(selectAuthProfile)?.id
    const manga = useAppSelector(state => selectMangaById(state, context.mangaId))
    const loadStatus = useAppSelector(selectCollectionsLoadStatus)
    const collections = useAppSelector(selectAuthProfileCollections)

    const isMangaInCollection = (manga: MangaEntity | null, collectionId: number) => {
        if (!manga) return
        
        return manga.context!.viewer.collections.findIndex(cId => cId == collectionId) != -1
    }

    const removeManga = async (collection: Collection) => {
        console.log("remove")
        if (!manga) return

        dispatch(removeMangaFromCollection({mangaId: manga?.data.id, collectionId: collection.id}))
    }

    const addManga = async (collection: Collection) => {
        console.log("add")
        if (!manga) return
        dispatch(addMangaIntoCollection({mangaId: manga.data.id, collectionId: collection.id}))
    }

    useEffect(() => {
        if (open && authProfileId === undefined) {
            dispatch(setAuthSnackbarOpen(true))
            onClose?.()
        }
    }, [open, authProfileId, onClose, dispatch])

    useEffect(() => {
        if (open && authProfileId !== undefined) {
            dispatch(loadCollections())
        }
    }, [open, authProfileId, dispatch])
    
    return (
        <>
            <Dialog
                open={open && authProfileId !== undefined}
                onClose={() => {
                    onClose?.()
                }}
            >
                <DialogTitle>Выберите коллекцию</DialogTitle>
                <DialogContent>
                    {loadStatus === "loading" ?
                        <Box
                            sx={{
                                display: "flex",
                                justifyContent: "center"
                            }}
                        >
                            <CircularProgress />
                        </Box>
                        : loadStatus === "failed" ?
                        <Typography role="alert">Не удалось загрузить коллекции.</Typography>
                        :
                        <List>
                            {collections?.map(collection => (
                                <ListItemButton
                                    key={`manga_page_collection_${collection.data.id}`}
                                    sx={{
                                        borderRadius: 1
                                    }}
                                    onClick={async () => {
                                        if (!manga) return

                                        isMangaInCollection(manga, collection.data.id) ? 
                                        removeManga(collection.data) : 
                                        addManga(collection.data)
                                    }}
                                >
                                    <Box
                                        sx={{
                                            ml: 2
                                        }}
                                    >
                                        <PostersStack 
                                            width="32px"
                                        />
                                    </Box>
                                    <Box
                                        sx={{
                                            width: "100%",
                                            display: "flex",
                                            justifyContent: "space-between",
                                            ml: 4
                                        }}
                                    >
                                        <Box
                                            sx={{
                                                display: "flex",
                                                flexDirection: "column"
                                            }}
                                        >
                                            <Box
                                                sx={{
                                                    display: "flex",
                                                    flexDirection: "row"
                                                }}
                                            >
                                                <Typography>{collection.data.name}</Typography>
                                                <Typography 
                                                    sx={{
                                                        ml: 2
                                                    }}
                                                    variant="caption"
                                                >
                                                    {collection.data.manga_count} тайтлов
                                                </Typography>
                                            </Box>
                                            <Typography variant="caption">{collection.data.privacy.name}</Typography>
                                        </Box>
                                        <Checkbox 
                                            checked={
                                                isMangaInCollection(manga, collection.data.id)
                                            }
                                        />
                                    </Box>
                                </ListItemButton>
                            ))}
                        </List>
                    }
                    <Button 
                        variant="contained"
                        fullWidth
                        startIcon={
                            <AddRoundedIcon />
                        }
                        onClick={() => dispatch(setCreateCollectionDialogOpen(true))}
                        sx={{
                            mt: 3
                        }}
                    >
                        Создать коллекцию
                    </Button>
                </DialogContent>
            </Dialog>
        </>
    )
}
