"use client"

import { Container } from "@mui/material"
import { range } from "lodash"
import CollectionBlockSkeleton from "@/features/collection/components/CollectionBlockSkeleton"
import type { RefObject } from "react"
import CollectionBlock from "@/features/collection/components/CollectionBlock"
import useSwitchButtons from "@/features/home/hooks/use-switch-buttons"
import { selectBlockByHash } from "@/features/home/states/home-page/slice"
import type { CollectionsListBlock } from "@/features/home/types"
import { useAppSelector } from "@/lib/state/hooks"
import Carousel from "@/features/home/components/ui/Carousel"
import CarouselTitle from "@/features/home/components/ui/CarouselTitle"
import CarouselList from "@/features/home/components/ui/CarouselList"

const breakpoints = {
    0: { slidesPerView: 1.2, spaceBetween: 10 },
    480: { slidesPerView: 2.2, spaceBetween: 12 },
    768: { slidesPerView: 3.2, spaceBetween: 16 },
    1024: { slidesPerView: 4.2, spaceBetween: 16 },
}

export default function CollectionsList({ hash, title, ref }: {
    hash: string,
    title: string,
    ref?: RefObject<HTMLDivElement | null>,
}) {
    const { nextButton, prevButton } = useSwitchButtons()
    const block = useAppSelector(state => selectBlockByHash(state, hash))
    const collections = (block?.data as CollectionsListBlock | undefined)?.data ?? []

    return (
        <Container maxWidth="lg" ref={ref}>
            <Carousel>
                <CarouselTitle prevButtonRef={prevButton} nextButtonRef={nextButton}>
                    {title}
                </CarouselTitle>
                <CarouselList prevButtonRef={prevButton} nextButtonRef={nextButton} breakpoints={breakpoints}>
                    {block?.status !== "loaded"
                        ? range(8).map(index => <CollectionBlockSkeleton key={index}/>)
                        : collections.map(collection => <CollectionBlock key={collection.id} collection={collection}/>)}
                </CarouselList>
            </Carousel>
        </Container>
    )
}
