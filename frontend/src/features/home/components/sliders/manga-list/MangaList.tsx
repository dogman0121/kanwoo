"use client"

import useBlockLoader from "@/features/home/hooks/use-block-loader"
import { Container } from "@mui/material"
import Carousel from "@/features/home/components/ui/Carousel"
import CarouselTitle from "@/features/home/components/ui/CarouselTitle"
import useSwitchButtons from "@/features/home/hooks/use-switch-buttons"
import CarouselList from "@/features/home/components/ui/CarouselList"
import { MangaShort } from "@/types/manga"
import { MangaItemSquare, MangaItemSquareSkeleton } from "@/features/manga/components/MangaItem"
import { range } from "lodash"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { RefObject, useEffect } from "react"
import { selectBlockByHash } from "@/features/home/states/home-page/slice"
import { MangaListBlock } from "@/features/home/types/hero"

export default function MangaList({
    hash,
    title,
    ref
}: {
    hash: string,
    title: string,
    ref?: RefObject<HTMLDivElement | null>
}) {
    const {nextButton, prevButton} = useSwitchButtons()

    const block = useAppSelector(state => selectBlockByHash(state, hash))

    const mangaList = (block?.data as MangaListBlock | undefined)?.data ?? []

    return (
        <Container maxWidth="lg" ref={ref}>
            <Carousel>
                <CarouselTitle
                    prevButtonRef={prevButton}
                    nextButtonRef={nextButton}
                >
                    {title}
                </CarouselTitle>
                <CarouselList
                    nextButtonRef={nextButton}
                    prevButtonRef={prevButton}
                >
                    {block?.status != "loaded" ? 
                        range(0, 16).map((idx) => <MangaItemSquareSkeleton key={`manga_carousel_item_${idx}_${Math.random()}`}/>)
                        :
                        mangaList.map(manga => (
                            <MangaItemSquare
                                key={`home_page_${hash}_${manga.id}`}
                                manga={manga}
                            />
                        ))
                    }
                </CarouselList>
            </Carousel>
        </Container>
    )
}