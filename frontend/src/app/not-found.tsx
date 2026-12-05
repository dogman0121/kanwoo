import { routes, toHref } from "@/constants/routes/main.routes";
import {Box, Button, Typography} from "@mui/material";
import { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: 'Страница найдена',
  description: 'Запрашиваемая страница не найдена.',
}

export default function NotFound() {
    return (
        <Box
            sx={{
                width: "100%",
                height: "85vh",
                display: "flex",
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "center",
                columnGap: "15px"
            }}
        >
            <Typography sx={{variant:"h1", fontSize:"56px"}}>404</Typography>
            <Box
                sx={{
                    display: "flex",
                    flexDirection: "column"
                }}
            >
                <Typography sx={{fontSize: "24px"}}>Упс... Что-то не так!</Typography>
                <Typography sx={{fontSize: "20px"}}>Страница не найдена</Typography>
                <Link href={toHref(routes.index)}
                    style={{
                        marginTop: "10px"
                    }}
                >
                    <Button
                        color="primary"
                        variant="contained"
                    >
                        На главную
                    </Button>
                </Link>
            </Box>
        </Box>
    )
}