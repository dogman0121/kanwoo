"use client"

import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { setAuthSnackbarOpen } from "@/features/global/states/app/slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { Button, ButtonProps } from "@mui/material"

export default function ButtonWithAuthorization({
    onClick,
    onUnauthorized,
    ...props
}: ButtonProps & { onUnauthorized?: () => void }) {
    const dispatch = useAppDispatch()

    const authProfile = useAppSelector(selectAuthProfile)
    
    const handleClick: NonNullable<ButtonProps["onClick"]> = (event) => {
        if (!authProfile) {
            event.preventDefault()
            dispatch(setAuthSnackbarOpen(true))
            onUnauthorized?.()
            return
        }

        onClick?.(event)
    }

    return (
        <Button onClick={handleClick} {...props}/>
    )
}
