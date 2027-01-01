import { HomeMapItem, HomeMapItemType } from "../types/hero"
import HeroSlider from "./sliders/hero/HeroSlider"
import LastAddedChapters from "./sliders/last-added-chapters/LastAddedChapters"
import MangaList from "./sliders/manga-list/MangaList"
import CollectionsList from "./sliders/collections-list/CollectionsList"
import PostsList from "./sliders/posts-list/PostsList"
import ReadingProgress from "./sliders/progress/ReadingProgress"
import { useEffect, useRef } from "react"
import { useAppSelector } from "@/lib/state/hooks"

export default function HomeBlock({
    item,
    onLoad
}: {
    item: HomeMapItem,
    onLoad: () => void
}) {

    const postsProfileId = useAppSelector(state =>
        item.type === HomeMapItemType.POSTS_LIST ? state.homePage.page.profileId : null
    )
    const blockRef = useRef<HTMLDivElement>(null);
    const intersectionObserverRef = useRef<IntersectionObserver>(null)
    const intersectionLocked = useRef(false)
    
    const onLoadRef = useRef<() => void>(() => {})

    useEffect(() => {
        onLoadRef.current = onLoad
    }, [onLoad])

    useEffect(() => {
        if (!blockRef.current) 
            return

        intersectionLocked.current = false
        intersectionObserverRef.current = new IntersectionObserver(([entries]) => {
            if (!entries.isIntersecting)
                return intersectionLocked.current = false

            if (intersectionLocked.current) return

            intersectionLocked.current = true
            onLoadRef.current()
        }, {rootMargin: "0px 0px 200px 0px"})

        intersectionObserverRef.current.observe(blockRef.current)

        return () => {
            intersectionObserverRef.current?.disconnect()
        }
    }, [blockRef.current, item.type, postsProfileId])

    return (
        <>
            {item.type == HomeMapItemType.HERO && (
                <HeroSlider hash={item.hash} ref={blockRef}/>
            )}
            {item.type == HomeMapItemType.READING_PROGRESSES && (
                <ReadingProgress hash={item.hash}/>
            )}
            {item.type == HomeMapItemType.MANGA_LIST && (
                <MangaList title={item.title} hash={item.hash} ref={blockRef}/>
            )}
            {item.type == HomeMapItemType.COLLECTIONS_LIST && (
                <CollectionsList title={item.title} hash={item.hash} ref={blockRef}/>
            )}
            {item.type == HomeMapItemType.POSTS_LIST && (
                <PostsList title={item.title} hash={item.hash} ref={blockRef}/>
            )}
            {item.type == HomeMapItemType.LAST_ADDED_CHAPTERS && (
                <LastAddedChapters hash={item.hash} ref={blockRef}/>
            )}
        </>
    )
}
