import { Chip } from "@mui/material";

export default function ShowMore({ onClick }: { onClick: () => void }){
    return (
        <Chip
            size="small"
            label="Показать еще"
            onClick={onClick}
            sx={{
                alignSelf: "flex-start"
            }}
        />
    )
}
