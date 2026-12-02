import { Metadata } from "next"
import { notFound } from "next/navigation"
import { chapterServerApi } from "@/features/chapter/api/server.api"
import { ApiError, SuccessResponse } from "@/lib/fetch/api-response.types"
import PPage from "./PPage"
import ChapterPage from "@/features/chapter/pages/ChapterPage"
import { Entity } from "@/lib/types/Entity.type"

function getChapterID(id: string) {
    const chapterID = Number(id)
    if (!/^\d+$/.test(id) || !Number.isSafeInteger(chapterID) || chapterID < 1) 
        notFound()
    return chapterID
}

async function loadChapterData<T>(load: () => Promise<T>): Promise<T> {
    try {
        return await load()
    } catch (error) {
        if (error instanceof ApiError && error.status === 404) notFound()
        throw error
    }
}

export async function generateMetadata({ 
    params 
}: {
    params: Promise<{id: string}>
}): Promise<Metadata>  {
    const {id} = await params;

    const chapterID = getChapterID(id)

    const {data: metadata} = await loadChapterData(
        () => chapterServerApi.getChapterMetadata(chapterID)
    )

    return {
        title: metadata.title,
        openGraph: {
            title: metadata.title,
            url: metadata.canonical,
        }
    }
}

export default async function Page({
    params
}: {
    params: Promise<{id: string}>
}) {
    const { id } = await params;

    const chapterID = getChapterID(id)
    const chapter = await loadChapterData(
        () => chapterServerApi.getChapter(chapterID)
    )

    const chapterEntity = {
        data: chapter.data,
        context: chapter.context,
    }

    return <ChapterPage chapter={chapterEntity} />
}
