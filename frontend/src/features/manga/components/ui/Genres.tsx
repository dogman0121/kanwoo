"use client"

import { useAppSelector } from "@/lib/state/hooks"
import { Genre } from "@/types/manga/manga";
import { Box, BoxProps, Chip } from "@mui/material";
import Link from "next/link";

function GenreItem({genre}: {genre: {id: number, name: string}}) {
    return (
        <Chip 
            component={Link}
            href={`/catalog?genre=${genre.id}`}
            label={genre.name}
            clickable
        />
    )
}

export function GenresContainer({sx, ...props}: BoxProps) {
    return (
        <Box 
            sx={{
                display: "flex",
                
                columnGap: "5px",
                rowGap: "5px",

                flexWrap: "wrap",
                ...sx
            }}
            {...props}
        />
    )
}

export default function Genres({
    genres,
    boxProps = {}
}: {
    genres: Genre[],
    boxProps?: BoxProps
}) {
    if (!genres?.length)
        return null;

    return (
        <GenresContainer
            {...boxProps}
        >
            {genres?.map((genre) => <GenreItem key={genre.id} genre={genre} />)}
        </GenresContainer>
    )

}