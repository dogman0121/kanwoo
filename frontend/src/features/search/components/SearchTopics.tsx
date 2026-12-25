import { Box, Chip, Stack, SxProps } from "@mui/material"
import CheckCircleTwoToneIcon from '@mui/icons-material/CheckCircleTwoTone';
import { CatalogTopic } from "../types/catalog-topic.type";
import CircleTwoToneIcon from '@mui/icons-material/CircleTwoTone';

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
    return (
        <Stack
            direction="row"
            spacing={1}
            sx={{
                overflowX: "auto",
                ...sx
            }}
        >
            <SearchTopicButton 
                label="Всё"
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
    )
}