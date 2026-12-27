import { Typography } from "@mui/material";

export default function ShowMore({ onClick }: { onClick: () => void }){
    return (
        <Typography
            variant="caption"
            color="primary"
            onClick={onClick}
            sx={{
                cursor: "pointer",
                "&:hover": {
                    textDecoration: "underline"
                }
            }}
        >
            показать еще
        </Typography>
    )
}
