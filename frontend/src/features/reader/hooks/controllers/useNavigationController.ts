"use client"

import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { useCallback } from "react"
import { selectNavOpen, selectOpenedDrawer, selectReadingSettingsOpen, setNavOpen, toggleNavOpen } from "../../states/ui/slice"


export default function useNavigationController() {
    const dispatch = useAppDispatch()

    const navOpen = useAppSelector(selectNavOpen)
    const drawerOpen = useAppSelector(selectOpenedDrawer) !== null
    const settingsOpen = useAppSelector(selectReadingSettingsOpen)

    const handleOpen = useCallback(() => {
        dispatch(setNavOpen(true))
    }, [dispatch])

    const handleClose = useCallback(() => {
        dispatch(setNavOpen(false))
    }, [dispatch])

    const handleToggle = useCallback(() => {
        dispatch(toggleNavOpen())
    }, [dispatch])

    return {
        navOpen,
        overlayOpen: drawerOpen || settingsOpen,
        open: handleOpen,
        close: handleClose,
        toggle: handleToggle
    }
}