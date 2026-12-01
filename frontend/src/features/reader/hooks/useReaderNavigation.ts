import { routes, toHref } from "@/constants/routes/main.routes"
import { useAppDispatch } from "@/lib/state/hooks"
import { useRouter } from "next/navigation"
import { toggleCommentsPanelOpen } from "../states/reader.slice"

export default function useReaderNavigation(previousChapterId?: number, nextChapterId?: number) {
    const router = useRouter()
    const dispatch = useAppDispatch()

    const goToChapter = (chapterId?: number) => {
        if (!chapterId) return

        router.replace(toHref(routes.chapters.item, { id: chapterId.toString() }))
    }

    return {
        hasPreviousChapter: Boolean(previousChapterId),
        hasNextChapter: Boolean(nextChapterId),
        onPreviousChapter: () => goToChapter(previousChapterId),
        onNextChapter: () => goToChapter(nextChapterId),
        onToggleComments: () => dispatch(toggleCommentsPanelOpen())
    }
}
