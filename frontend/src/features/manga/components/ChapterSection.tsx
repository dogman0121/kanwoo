"use client"

import LoadingBox from "@/components/loading/LoadingBox"
import { routes, toHref } from "@/constants/routes/main.routes"
import { ChaptersList, ChaptersListHeader, ChaptersTabPanel, TranslationTab, TranslationTabs } from "@/features/chapter/components/ChaptersTabs"
import { selectManga } from "@/features/manga/states/manga-page/page/slice"
import { selectCurrTranslation, selectTranslations, selectTranslationsBlocksMap, selectTranslationsError, selectTranslationsLoaded } from "@/features/manga/states/manga-page/translations/selectors"
import { fetchChapters, fetchTranslations, reverseChapters, setCurrTranslation, subscribeTranslation } from "@/features/manga/states/manga-page/translations/slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { useRouter } from "next/navigation"
import { useCallback, useEffect, useId, useTransition } from "react"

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

    const [translationsLoading, startLoadingTranslations] = useTransition()
    const [chaptersLoading, startLoadingChapters] = useTransition()

    const panelId = useId()

    const loadTranslations = useCallback(() => {
        if (!mangaSlug) return

        startLoadingTranslations(async () => {
            await dispatch(fetchTranslations(mangaSlug))
        })
    }, [dispatch, mangaSlug])

    const loadChapters = useCallback(() => {
        if (!currentTranslation) return

        startLoadingChapters(async () => {
            await dispatch(
                fetchChapters(currentTranslation.id)
            )
        })

    }, [dispatch, currentTranslation])

    useEffect(() => {
        if (!loaded) loadTranslations()
    }, [loaded, loadTranslations])

    useEffect(() => {
        if (!currentTranslation) return

        if (blocks[currentTranslation.id].loaded) return

        loadChapters()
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
                                loading={chaptersLoading || (!loaded && !error)}
                                error={Boolean(error) && !chaptersLoading}
                                errorMessage={error === "no_internet_error" ? connectionError : undefined}
                                onRetry={loadChapters}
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
