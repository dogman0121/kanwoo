"use client"

import { Box, ButtonBase } from "@mui/material"
import Link from "next/link"
import { ReactNode } from "react"

export default function DateListItem({ href, children, startAdornment, endAdornment }: {
    href: string,
    children: ReactNode,
    startAdornment?: ReactNode,
    endAdornment?: ReactNode
}) {
    return (
        <Box sx={{ display: "flex", alignItems: "center", pr: { xs: 1, sm: 3 } }}>
            <ButtonBase component={Link} href={href} sx={{
                flex: 1, minWidth: 0, justifyContent: "flex-start", textAlign: "left",
                gap: { xs: 2, sm: 4 }, p: { xs: 2, sm: 3 },
                "&.Mui-focusVisible": { bgcolor: "action.focus" }
            }}>
                {startAdornment}
                <Box sx={{ minWidth: 0 }}>{children}</Box>
            </ButtonBase>
            {endAdornment}
        </Box>
    )
}
