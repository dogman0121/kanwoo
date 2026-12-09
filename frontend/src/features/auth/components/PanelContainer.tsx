import { Paper } from "@mui/material"
import React from "react"

export default function PanelContainer({
    children
}: {
    children?: React.ReactNode
}) {
    return (
        <Paper
            sx={{
                padding: "16px 24px 20px",
                borderRadius: "20px",
                border: "none",

                width: "min(480px, 100vw)",
                maxWidth: "100%",
                boxSizing: "border-box",
            }}
        >
            {children}
        </Paper>
    )
}
