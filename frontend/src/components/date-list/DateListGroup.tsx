"use client"

import { Accordion, AccordionDetails, AccordionSummary, Divider, Paper, Stack, Typography } from "@mui/material"
import { formatDate } from "./format-date"
import ExpandMoreRoundedIcon from "@mui/icons-material/ExpandMoreRounded"
import {ReactNode, useId} from "react"

export default function DateListGroup({ date, children, allowHide = true }: { date: string, children: ReactNode, allowHide?: boolean }) {
    const id = useId()

    const content = (
        <Paper sx={{ borderRadius: 2, overflow: "hidden" }}>
            <Stack divider={<Divider sx={{ mx: { xs: 2, sm: 3 } }} />}>
                {children}
            </Stack>
        </Paper>
    )

    if (!allowHide) {
        return (
            <Stack component="section" aria-labelledby={`${id}-heading`} spacing={2}>
                <Typography
                    component="h2"
                    id={`${id}-heading`}
                    sx={{ color: "text.secondary", fontSize: 14, fontWeight: 500, lineHeight: "20px" }}
                >
                    <time dateTime={date}>{formatDate(date)}</time>
                </Typography>
                {content}
            </Stack>
        )
    }

    return (
        <Accordion 
            defaultExpanded 
            disableGutters 
            elevation={0} 
            square
            slotProps={{ 
                heading: { 
                    component: "h2" 
                }
            }}
            sx={{ 
                bgcolor: "transparent", 
                backgroundImage: "none", 
                "&::before": { 
                    display: "none" 
                } 
            }}
        >
            <AccordionSummary 
                id={`${id}-heading`} 
                aria-controls={`${id}-content`}
                expandIcon={
                    <ExpandMoreRoundedIcon 
                        sx={{ 
                            fontSize: 18 
                        }} 
                    />
                }
                sx={{
                    p: 0, 
                    minHeight: 0, 
                    width: "fit-content", 
                    flexDirection: "row-reverse", 
                    gap: 1,
                    color: "text.secondary",

                    "& .MuiAccordionSummary-content": { 
                        my: 0, 
                        flexGrow: 0 
                    },
                    "& .MuiAccordionSummary-expandIconWrapper": { 
                        color: "inherit" 
                    },
                    "&:hover:not(.Mui-disabled)": { 
                        bgcolor: "transparent" 
                    },
                    "&.Mui-focusVisible": {
                        bgcolor: "action.focus", 
                        borderRadius: 1 
                    }
                }}>
                <Typography 
                    component="span" 
                    sx={{ 
                        fontSize: 14, 
                        fontWeight: 500, 
                        lineHeight: "20px" 
                    }}
                >
                    <time dateTime={date}>{formatDate(date)}</time>
                </Typography>
            </AccordionSummary>
            <AccordionDetails sx={{ p: 0, mt: 2 }}>
                {content}
            </AccordionDetails>
        </Accordion>
    )
}
