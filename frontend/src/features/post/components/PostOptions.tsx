"use client"

import { useId, useRef, useState } from "react"
import { IconButton, ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material"
import DeleteOutlineRounded from "@mui/icons-material/DeleteOutlineRounded"
import MoreVertIcon from "@mui/icons-material/MoreVert"
import Confirmation from "@/components/Confirmation"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { deletePost } from "../states/thunks"
import { selectPostById, selectPostBusy } from "../states/selectors"

export default function PostOptions({ id }: { id: number }) {
    const menuId = useId()
    const dispatch = useAppDispatch()
    const block = useAppSelector(state => selectPostById(state, id))
    const busy = useAppSelector(state => selectPostBusy(state, id))
    const [optionsMenuOpen, setOptionsMenuOpen] = useState(false)
    const optionsButtonRef = useRef<HTMLButtonElement>(null)

    if (!block?.context.can_delete) return null

    return (
        <>
            <IconButton
                ref={optionsButtonRef}
                aria-label="Действия с постом"
                aria-haspopup="menu"
                aria-controls={optionsMenuOpen ? menuId : undefined}
                aria-expanded={optionsMenuOpen}
                disabled={busy}
                onClick={() => setOptionsMenuOpen(true)}
                size="small"
            >
                <MoreVertIcon />
            </IconButton>
            <Menu
                id={menuId}
                open={optionsMenuOpen}
                onClose={() => setOptionsMenuOpen(false)}
                anchorEl={optionsButtonRef.current}
            >
                <Confirmation message="Удалить пост? Пост и его обсуждение исчезнут из профиля." onConfirm={() => {
                    setOptionsMenuOpen(false)
                    dispatch(deletePost(id))
                }}>
                    <MenuItem disabled={busy}>
                        <ListItemIcon><DeleteOutlineRounded /></ListItemIcon>
                        <ListItemText>Удалить</ListItemText>
                    </MenuItem>
                </Confirmation>
            </Menu>
        </>
    )
}
