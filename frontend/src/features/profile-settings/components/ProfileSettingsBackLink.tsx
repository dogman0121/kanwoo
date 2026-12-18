import ArrowBackRoundedIcon from "@mui/icons-material/ArrowBackRounded"
import { Button } from "@mui/material"
import Link from "next/link"
import { useRouter } from "next/navigation"
import Confirmation from "@/components/Confirmation"
import { routes, toHref } from "@/constants/routes/main.routes"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { useAppSelector } from "@/lib/state/hooks"

export default function ProfileSettingsBackLink({ isDirty }: { isDirty: boolean }) {
    const profile = useAppSelector(selectAuthProfile)
    const router = useRouter()

    if (!profile) return null

    const href = toHref(routes.profiles.item, { slug: profile.slug })
    const buttonProps = {
        variant: "contained",
        color: "inherit",
        size: "small",
        startIcon: <ArrowBackRoundedIcon />,
        sx: { mb: 2 },
        children: "К профилю",
    } as const

    if (isDirty) {
        return (
            <Confirmation
                message="Вернуться к профилю без сохранения изменений?"
                onConfirm={() => router.push(href)}
            >
                <Button type="button" {...buttonProps} />
            </Confirmation>
        )
    }

    return <Button component={Link} href={href} {...buttonProps} />
}
