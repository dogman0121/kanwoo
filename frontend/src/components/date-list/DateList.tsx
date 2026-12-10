import { Stack } from "@mui/material"
import { ReactNode } from "react"

export default function DateList({ children }: { children: ReactNode }) {
    return <Stack spacing={4} sx={{ pt: 1, pb: 4 }}>{children}</Stack>
}
