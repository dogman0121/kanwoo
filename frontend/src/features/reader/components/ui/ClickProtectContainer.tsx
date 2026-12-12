import { Box } from "@mui/material";
import React from "react";

export default function ClickProtectContainer({
    children
}: {
    children: React.ReactNode
}) {
    return (
        <Box
            data-reader-ignore-gestures
        >
            {children}
        </Box>
    )
}
