import { useContext } from "react";
import SearchContext from "../../context/SearchContext";
import { Box, ListItemButton, SxProps, Typography } from "@mui/material";
import SearchList from "./SearchList";
import Poster from "@/features/manga/components/ui/Poster";
import { Manga } from "@/types/manga";
import Link from "next/link";
import { routes, toHref } from "@/constants/routes/main.routes";
import { MangaShort } from "@/features/manga/types";


function MangaItem({ 
    item,
    onClick 
}: { 
    item: Manga,
    onClick?: () => void
}) {


    return (
        <ListItemButton
            component={Link}
            href={toHref(routes.manga.item, {slug: item.slug})}
            data-search-result
            onClick={onClick}
            sx={{
                display: "flex",
                flexDirection: "row",
                width: "100%",
                gap: 2,
                "&.Mui-focusVisible": { bgcolor: "action.focus" },
            }}
        >
            <Poster src={item.poster?.thumbnail || ""} width="50px" />
            <Box
                sx={{
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "center"
                }}
            >
                <Typography sx={{fontWeight: 600}}>{item.name}</Typography>
                <Box>
                    <Typography variant="caption" color="textSecondary">
                        {item.type.name}
                    </Typography>
                    <Typography variant="caption" color="textSecondary" sx={{ml: 2}}>
                        {item.year}
                    </Typography>
                </Box>
            </Box>
        </ListItemButton>
    )
}

function SearchListModal({ sx, onChoose }: { 
    sx?: SxProps, 
    onChoose?: (m?: MangaShort) => void 
}) {
    const { results } = useContext(SearchContext);

    const handleChoose = (item: MangaShort) => {
        onChoose?.(item)
    }

    return (
        <>
            <SearchList 
                sx={{
                    display: "flex",
                    flexDirection: "column",
                    ...sx
                }}
            >
                {(results.slice(0, 10) as Manga[]).map((result: Manga) => 
                    <MangaItem 
                        item={result} 
                        key={result.id}
                        onClick={() => {
                            handleChoose?.(result)
                        }}
                    />
                )}
            </SearchList>
        </>
    )
}

export default SearchListModal;
