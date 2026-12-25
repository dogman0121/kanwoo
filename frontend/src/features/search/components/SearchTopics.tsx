import { Box, Chip, Dialog, DialogContent, DialogTitle, IconButton, Stack, SxProps } from "@mui/material"
import CheckCircleTwoToneIcon from '@mui/icons-material/CheckCircleTwoTone';
import { CatalogTopic } from "../types/catalog-topic.type";
import CircleTwoToneIcon from '@mui/icons-material/CircleTwoTone';
import { useState } from "react";
import CloseRoundedIcon from '@mui/icons-material/CloseRounded';


function DefaultTopic({
    selected,
    onClick
}: {
    selected: boolean,
    onClick?: () => void
}) {
    return (
        <SearchTopicButton 
            label="Всё"
            selected={selected}
            onClick={() => onClick?.()}
        />
    )
}

export function SearchTopicButton({
    label,
    textColor,
    backgroundColor,
    selected,
    onClick
}: {
    label: string,
    textColor?: string,
    backgroundColor?: string,
    selected: boolean,
    onClick?: () => void
}) {

    const Icon = selected ? CheckCircleTwoToneIcon: CircleTwoToneIcon

    return (
        <Chip 
            clickable
            size="small"
            icon={
                <Icon 
                    fontSize="small" 
                    style={{
                        ...(textColor && {color: textColor})
                    }}
                />
            }
            label={label}
            sx={{
                ...(backgroundColor && {
                    bgcolor: backgroundColor,
                    "&:hover": {
                        bgcolor: backgroundColor
                    }
                }),
                ...(textColor && {color: textColor})
            }}
            onClick={onClick}
        />
    )
}

export default function SearchTopics({
    value,
    topics,
    onChange,
    sx
}: {
    value: string | null
    topics: CatalogTopic[]
    onChange?: (topic: CatalogTopic | null) => void
    sx?: SxProps
}) {

    const MAX_TOPICS = 6

    const [allTopicsDialogOpen, setAllTopicsDialogOpen] = useState(false)

    return (
        <>
            <Box
                sx={{
                    display: "flex",
                    flexDirection: "row",
                    justifyContent: "space-between"
                }}
            >
                <Stack
                    direction="row"
                    spacing={1}
                    sx={{
                        overflowX: "auto",
                        scrollbarWidth: "none",

                        ...sx
                    }}
                >
                    <DefaultTopic 
                        selected={value == null}
                        onClick={() => onChange?.(null)}
                    />
                    {topics.map(topic => (
                        <SearchTopicButton 
                            key={`topic_${topic.slug}`}
                            label={topic.name}
                            textColor={topic.text_color}
                            backgroundColor={topic.background_color}
                            selected={value == topic.slug}
                            onClick={() => onChange?.(topic)}
                        />
                    ))}
                </Stack>
                <Box
                    sx={{
                        pl: 1
                    }}
                >
                    {topics.length > MAX_TOPICS && (
                        <Chip 
                            size="small"
                            clickable
                            label="ещё"
                            onClick={() => setAllTopicsDialogOpen(true)}
                        />
                    )}
                </Box>
            </Box>
            <Dialog
                open={allTopicsDialogOpen}
                onClose={() => setAllTopicsDialogOpen(false)}
            >
                <DialogTitle
                    sx={{
                        display: "flex",
                        justifyContent: "space-between"
                    }}
                >
                    Список подборок
                    <IconButton
                        onClick={() => setAllTopicsDialogOpen(false)}
                    >
                        <CloseRoundedIcon />
                    </IconButton>
                </DialogTitle>
                <DialogContent
                    sx={{
                        display: "flex",
                        flexDirection: "row",
                        flexWrap: "wrap",

                        gap: 1
                    }}
                >
                    <DefaultTopic 
                        selected={value == null}
                        onClick={() => onChange?.(null)}
                    />

                    {topics.map(topic => (
                        <SearchTopicButton 
                            key={`topic_${topic.slug}`}
                            label={topic.name}
                            textColor={topic.text_color}
                            backgroundColor={topic.background_color}
                            selected={value == topic.slug}
                            onClick={() => onChange?.(topic)}
                        />
                    ))}
                </DialogContent>
            </Dialog>
        </>
    )
}