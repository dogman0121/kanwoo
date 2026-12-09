"use client"

import Login from "../panels/core/Login"
import Register from "../panels/core/Register"
import ResetPassword from "../panels/core/ResetPassword"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { selectSection, setSection } from "@/features/auth/states/auth/slice"
import { AuthSection } from "@/features/auth/types"
import { useEffect } from "react"

export const YANDEX_OAUTH_CONTAINER_ID = "yandex_oauth_container"

export default function Auth({
    section,
    onLogin,
    onRegister
}: {
    section?: AuthSection,
    onLogin?: () => void,
    onRegister?: () => void
}) {
    const dispatch = useAppDispatch()

    const currSection = useAppSelector(selectSection)

    useEffect(() => {
        if (section) {
            dispatch(setSection(section))
        }
    }, [section, dispatch])

    return (
        <>
            {currSection == AuthSection.LOGIN && <Login onSuccess={onLogin} />}
            {currSection == AuthSection.REGISTER && <Register onSuccess={onRegister}/>}
            {currSection == AuthSection.FORGOT && <ResetPassword />}
        </>
    )
}
