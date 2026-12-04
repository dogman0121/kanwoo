"use client"

import BottomPanel, { BottomPanelBody, BottomPanelHeader } from "@/components/BottomPanel"
import LoadingBox from "@/components/loading/LoadingBox"
import { COMMENTS_DRAWER_WIDTH } from "@/constants/chapter-page"
import { selectAuthProfile } from "@/features/auth/states/auth-profile"
import { ChaptersList, ChaptersListHeader, ChaptersTabPanel, TranslationTab, TranslationTabs } from "@/features/chapter/components/ChaptersTabs"
import { selectDeviceType } from "@/features/global/states/app/slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import CloseRoundedIcon from "@mui/icons-material/CloseRounded"
import { Drawer, IconButton, Typography } from "@mui/material"
import { useEffect, useId, useState } from "react"
import { clearReaderChaptersCache, fetchReaderTranslations, fetchTranslationChapters, selectReaderSubscription, selectReaderTranslationChapters, selectReaderTranslations, updateReaderSubscription } from "../states/chapters/slice"
import { selectCurrentChapterBlock } from "../states/reader/selectors"

interface ReaderChaptersPanelProps {
    open: boolean
    translationId?: number
    onClose: () => void
    onSelectChapter: (chapterId: number) => void
}

function ReaderChaptersContent({
    translationId,
    onClose,
    onSelectChapter
}: Omit<ReaderChaptersPanelProps, "open">) {
    const dispatch = useAppDispatch()
    const authProfile = useAppSelector(selectAuthProfile)
    const context = useAppSelector(selectCurrentChapterBlock)?.context
    const mangaSlug = context?.manga.slug!
    const currentTranslation = context?.translation
    const needsTranslations = Boolean(mangaSlug) && !currentTranslation?.is_official
    const [selectedId, setSelectedId] = useState(translationId)
    const translationsRequest = useAppSelector(state => selectReaderTranslations(state, mangaSlug))
    const chaptersRequest = useAppSelector(state => (
        selectedId === undefined ? undefined : selectReaderTranslationChapters(state, selectedId)
    ))
    const subscription = useAppSelector(state => selectReaderSubscription(state, selectedId))
    const [reverse, setReverse] = useState(false)
    const [signInRequired, setSignInRequired] = useState(false)
    const panelId = useId()

    useEffect(() => {
        if (mangaSlug && !currentTranslation?.is_official && !translationsRequest) {
            dispatch(fetchReaderTranslations(mangaSlug))
        }
    }, [currentTranslation?.is_official, dispatch, mangaSlug, translationsRequest])

    useEffect(() => {
        if (selectedId !== undefined && !chaptersRequest) {
            dispatch(fetchTranslationChapters(selectedId))
        }
    }, [chaptersRequest, dispatch, selectedId])

    useEffect(() => {
        if (authProfile && selectedId !== undefined && !subscription) {
            dispatch(updateReaderSubscription({ translationId: selectedId }))
        }
    }, [authProfile, dispatch, selectedId, subscription])

    const handleSubscribe = (translationId: number) => {
        if (!authProfile) {
            setSignInRequired(true)
            return
        }

        const subscribed = subscription?.subscribed
        dispatch(updateReaderSubscription({
            translationId,
            subscribed: subscribed === undefined ? undefined : !subscribed
        }))
    }

    const translations = translationsRequest?.status === "loaded" ? translationsRequest.data : []
    const availableTranslations = currentTranslation && !translations.some(item => item.id === currentTranslation.id)
        ? [currentTranslation, ...translations]
        : translations
    const translationIds = new Set(availableTranslations.map(translation => translation.id))
    if (selectedId !== undefined) translationIds.add(selectedId)

    return (
        <>
            <BottomPanelHeader sx={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                Главы
                <IconButton aria-label="Закрыть список глав" onClick={onClose}>
                    <CloseRoundedIcon />
                </IconButton>
            </BottomPanelHeader>
            <BottomPanelBody sx={{ overflowY: "auto", flex: 1 }}>
                <LoadingBox
                    loading={needsTranslations && (!translationsRequest || translationsRequest.status === "loading")}
                    error={needsTranslations && translationsRequest?.status === "error"}
                    errorMessage="Не удалось загрузить переводы"
                    onRetry={() => dispatch(fetchReaderTranslations(mangaSlug))}
                >
                    {mangaSlug && !currentTranslation?.is_official && (
                        <>
                            {selectedId !== undefined && availableTranslations.length > 0 && (
                                <TranslationTabs currTranslationID={selectedId} onChange={setSelectedId}>
                                    {availableTranslations.map(translation => (
                                        <TranslationTab key={translation.id} translation={translation} panelId={`${panelId}-${translation.id}`} />
                                    ))}
                                </TranslationTabs>
                            )}
                        </>
                    )}
                    {selectedId === undefined ? <ChaptersList chapters={[]} /> : Array.from(translationIds, id => (
                        <ChaptersTabPanel key={id} id={`${panelId}-${id}`} currTranslationID={selectedId} translationID={id}>
                            <ChaptersListHeader
                                isSubscribed={subscription?.subscribed ?? false}
                                onSubscribe={() => handleSubscribe(id)}
                                onReverse={() => setReverse(value => !value)}
                            />
                            {signInRequired && !authProfile && (
                                <Typography role="alert" color="error">Войдите в профиль, чтобы подписаться на перевод.</Typography>
                            )}
                            {subscription?.status === "error" && (
                                <Typography role="alert" color="error">
                                    {subscription.subscribed === undefined
                                        ? "Не удалось загрузить состояние подписки. Попробуйте ещё раз."
                                        : "Не удалось изменить подписку. Попробуйте ещё раз."}
                                </Typography>
                            )}
                            <LoadingBox
                                loading={!chaptersRequest || chaptersRequest.status === "loading"}
                                error={chaptersRequest?.status === "error"}
                                onRetry={() => dispatch(fetchTranslationChapters(id))}
                            >
                                <ChaptersList
                                    chapters={chaptersRequest?.status === "loaded" ? chaptersRequest.data : []}
                                    reverse={reverse}
                                    onChoose={onSelectChapter}
                                />
                            </LoadingBox>
                        </ChaptersTabPanel>
                    ))}
                </LoadingBox>
            </BottomPanelBody>
        </>
    )
}

export default function ReaderChaptersPanel({ open, ...props }: ReaderChaptersPanelProps) {
    const dispatch = useAppDispatch()
    const deviceType = useAppSelector(selectDeviceType)

    useEffect(() => {
        return () => {
            dispatch(clearReaderChaptersCache())
        }
    }, [dispatch])

    const inner = open && <ReaderChaptersContent key={props.translationId} {...props} />

    return deviceType === "mobile" ? (
        <BottomPanel open={open} onClose={props.onClose} sx={{ height: "65%", overflow: "hidden" }}>
            {inner}
        </BottomPanel>
    ) : (
        <Drawer
            open={open}
            variant="persistent"
            anchor="right"
            onClose={props.onClose}
            slotProps={{ paper: { elevation: 1, sx: { width: COMMENTS_DRAWER_WIDTH } } }}
        >
            {inner}
        </Drawer>
    )
}
