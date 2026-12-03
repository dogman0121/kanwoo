"use client"

import LoadingBox from "@/components/loading/LoadingBox"
import { routes, toHref } from "@/constants/routes/main.routes"
import { ChaptersList, ChaptersListHeader, ChaptersTabPanel, TranslationTab, TranslationTabs } from "@/features/chapter/components/ChaptersTabs"
import { selectManga } from "@/features/manga/states/manga-page/page/slice"
import { selectCurrTranslation, selectTranslations, selectTranslationsBlocksMap, selectTranslationsError, selectTranslationsLoaded } from "@/features/manga/states/manga-page/translations/selectors"
import { fetchChapters, fetchTranslations, reverseChapters, setCurrTranslation, subscribeTranslation } from "@/features/manga/states/manga-page/translations/slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useId, useState } from "react"

const connectionError = "Произошла ошибка. Проверьте соединение с интернетом и нажмите 'Обновить'"

export default function ChaptersSection() {
    const dispatch = useAppDispatch()
    const router = useRouter()
    const mangaSlug = useAppSelector(selectManga)?.data.slug
    const translations = useAppSelector(selectTranslations)
    const currentTranslation = useAppSelector(selectCurrTranslation)?.data
    const loaded = useAppSelector(selectTranslationsLoaded)
    const error = useAppSelector(selectTranslationsError)
    const blocks = useAppSelector(selectTranslationsBlocksMap)

    const [translationsLoading, setTranslationsLoading] = useState(false)
    const [chaptersLoading, setChaptersLoading] = useState<Record<number, boolean>>({})

    const panelId = useId()

    const loadTranslations = useCallback(async () => {
        if (!mangaSlug) return

        setTranslationsLoading(true)
        try {
            await dispatch(fetchTranslations(mangaSlug))
        } finally {
            setTranslationsLoading(false)
        }
    }, [dispatch, mangaSlug])

    const loadChapters = useCallback(async (translationId: number) => {
        if (chaptersLoading[translationId]) return

        setChaptersLoading(previous => ({ ...previous, [translationId]: true }))
        try {
            await dispatch(fetchChapters(translationId))
        } finally {
            setChaptersLoading(previous => ({ ...previous, [translationId]: false }))
        }
    }, [chaptersLoading, dispatch])

    useEffect(() => {
        if (!loaded) loadTranslations()
    }, [loaded, loadTranslations])

    useEffect(() => {
        if (!currentTranslation) return

        const block = blocks[currentTranslation.id]
        if (block.loaded || block.error) return

        loadChapters(currentTranslation.id)
    }, [blocks, loadChapters, currentTranslation])

    if (!mangaSlug) return null

    return (
        <LoadingBox
            loading={translationsLoading || !loaded}
            error={Boolean(error) && !translationsLoading}
            errorMessage={error === "no_internet_error" ? connectionError : undefined}
            onRetry={loadTranslations}
        >
            {currentTranslation ? (
                <>
                    {!currentTranslation.is_official && (
                        <TranslationTabs
                            currTranslationID={currentTranslation.id}
                            onChange={id => dispatch(setCurrTranslation(id))}
                        >
                            {translations.map(({ data }) => (
                                <TranslationTab key={data.id} translation={data} panelId={`${panelId}-${data.id}`} />
                            ))}
                        </TranslationTabs>
                    )}
                    {translations.map(({ data }) => (
                        <ChaptersTabPanel
                            key={data.id}
                            id={`${panelId}-${data.id}`}
                            currTranslationID={currentTranslation.id}
                            translationID={data.id}
                        >
                            <ChaptersListHeader
                                isSubscribed={blocks[data.id].translation.context?.viewer.is_subscribed || false}
                                onSubscribe={() => dispatch(subscribeTranslation(data.id))}
                                onReverse={() => dispatch(reverseChapters(data.id))}
                            />
                            <LoadingBox
                                loading={chaptersLoading[data.id] || (!blocks[data.id].loaded && !blocks[data.id].error)}
                                error={Boolean(blocks[data.id].error) && !chaptersLoading[data.id]}
                                errorMessage={blocks[data.id].error === "no_internet_error" ? connectionError : undefined}
                                onRetry={() => loadChapters(data.id)}
                            >
                                <ChaptersList 
                                    chapters={
                                        blocks[data.id]?.chapters?.map(chapter => chapter.data) ?? []
                                    } 
                                    onChoose={(chapterID: number) => {
                                        router.push(toHref(routes.chapters.item, {id: chapterID.toString()}))
                                    }}
                                    reverse={blocks[data.id]?.reverse} 
                                />
                            </LoadingBox>
                        </ChaptersTabPanel>
                    ))}
                </>
            ) : (
                <ChaptersList chapters={[]} />
            )}
        </LoadingBox>
    )
}
