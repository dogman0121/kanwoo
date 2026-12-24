"use client"

import SearchInputDesktop from "@/features/search/components/SearchInputDesktop";
import SearchProvider from "@/features/search/SearchProvider";
import SearchSectionSelector from "@/features/search/components/SearchSectionSelector";
import { Box, Container, Grid, Paper, Typography, useTheme } from "@mui/material";
import Filters from "../components/Filters";
import SearchResults from "../components/SearchResults";

export default function CatalogPageDesktop() {
    const theme = useTheme()

    return (
        <Container maxWidth="lg">
            <Typography 
                variant="h1"
                sx={{
                    mt: 2,
                }}
            >
                Каталог
            </Typography>
            <SearchProvider fromSearchParams={true} processEmptyQuery={true}>
                <Grid
                    container
                    columns={10}
                    spacing={3}
                    sx={{
                        flexGrow: 1
                    }}
                >
                    <Grid size={7}>
                        <SearchInputDesktop
                            fullWidth
                            sx={{
                                bgcolor: "background.paper"
                            }}
                        />
                        <SearchSectionSelector 
                            sx={{
                                mt: 1
                            }}
                        />
                        <SearchResults />
                    </Grid>
                    <Grid size={3}>
                        <Paper
                            variant="outlined"
                            sx={{
                                borderRadius: 3,
                                position: "sticky",
                                top: `calc(54px + ${theme.spacing(4)})`,
                                px: 4,
                                pt: 3,
                                pb: 6,
                                boxShadow: "none"
                            }}
                        >
                            <Filters />
                        </Paper>
                    </Grid>
                </Grid>
            </SearchProvider>
        </Container>
    )
}