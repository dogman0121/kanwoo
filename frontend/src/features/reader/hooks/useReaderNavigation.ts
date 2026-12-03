import { routes, toHref } from "@/constants/routes/main.routes"
import { useAppDispatch } from "@/lib/state/hooks"
import { useRouter } from "next/navigation"
import { closeChaptersPanel, toggleCommentsPanelOpen } from "../states/ui/slice"

export default function useReaderNavigation(
    previousChapterId: number | undefined,
    nextChapterId: number | undefined,
    initializeNextChapter: (chapterId: number) => void,
    initializing = false
) {
    const router = useRouter()
    const dispatch = useAppDispatch()

    const goToChapter = (chapterId?: number) => {
        if (!chapterId) return

        router.replace(toHref(routes.chapters.item, { id: chapterId.toString() }))
    }

    return {
        hasPreviousChapter: Boolean(previousChapterId),
        hasNextChapter: Boolean(nextChapterId) && !initializing,
        onPreviousChapter: () => goToChapter(previousChapterId),
        onNextChapter: () => {
            if (nextChapterId && !initializing) initializeNextChapter(nextChapterId)
        },
        onSelectChapter: (chapterId: number) => {
            dispatch(closeChaptersPanel())
            goToChapter(chapterId)
        },
        onToggleComments: () => dispatch(toggleCommentsPanelOpen())
    }
}
