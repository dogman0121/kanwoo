"use client"

import { Container } from "@mui/material"
import { range } from "lodash"
import PostSkeleton from "@/features/post/components/PostSkeleton"
import { type RefObject, useState } from "react"
import PostCard from "@/features/post/components/PostCard"
import PostDiscussion from "@/features/post/components/PostDiscussion"
import useSwitchButtons from "@/features/home/hooks/use-switch-buttons"
import { selectBlockByHash } from "@/features/home/states/home-page/slice"
import type { PostsListBlock } from "@/features/home/types"
import { useAppSelector } from "@/lib/state/hooks"
import Carousel from "@/features/home/components/ui/Carousel"
import CarouselTitle from "@/features/home/components/ui/CarouselTitle"
import CarouselList from "@/features/home/components/ui/CarouselList"

const breakpoints = {
    0: { slidesPerView: 1.1, spaceBetween: 10 },
    640: { slidesPerView: 1.5, spaceBetween: 12 },
    768: { slidesPerView: 2.2, spaceBetween: 16 },
    1024: { slidesPerView: 3.2, spaceBetween: 16 },
}

export default function PostsList({ hash, title, ref }: {
    hash: string,
    title: string,
    ref?: RefObject<HTMLDivElement | null>,
}) {
    const { nextButton, prevButton } = useSwitchButtons()
    const block = useAppSelector(state => selectBlockByHash(state, hash))
    const entities = useAppSelector(state => state.posts.feed.entities)
    const posts = (block?.data as PostsListBlock | undefined)?.data ?? []
    const [discussionPostId, setDiscussionPostId] = useState<number | null>(null)

    return (
        <Container maxWidth="lg" ref={ref}>
            <Carousel>
                <CarouselTitle prevButtonRef={prevButton} nextButtonRef={nextButton}>
                    {title}
                </CarouselTitle>
                <CarouselList prevButtonRef={prevButton} nextButtonRef={nextButton} breakpoints={breakpoints}>
                    {block?.status !== "loaded" ? 
                        range(6).map(index => <PostSkeleton key={index}/>)
                        : 
                        posts.filter(post => entities[post.data.id]).map(({ data: post }) => (
                            <PostCard key={post.id} postId={post.id}
                                onOpenComments={() => setDiscussionPostId(post.id)}/>
                        ))}
                </CarouselList>
            </Carousel>
            {block?.status === "loaded" && discussionPostId !== null && entities[discussionPostId] && <PostDiscussion postId={discussionPostId} onClose={() => setDiscussionPostId(null)}/>}
        </Container>
    )
}
