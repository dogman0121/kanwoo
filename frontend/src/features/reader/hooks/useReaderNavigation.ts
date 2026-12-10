import { routes, toHref } from "@/constants/routes/main.routes"
import { useAppDispatch } from "@/lib/state/hooks"
import { useRouter } from "next/navigation"
import { closeChaptersPanel, toggleCommentsPanelOpen } from "../states/ui/slice"

export default function useReaderNavigation(
    previousChapterId: number | undefined,
    nextChapterId: number | undefined,
    initializeChapter: (chapterId: number) => void,
    initializing = false
) {
    const dispatch = useAppDispatch()

    return {
        hasPreviousChapter: Boolean(previousChapterId),
        hasNextChapter: Boolean(nextChapterId) && !initializing,
        onPreviousChapter: () => {
            if (previousChapterId && !initializing) initializeChapter(previousChapterId)
        },
        onNextChapter: () => {
            if (nextChapterId && !initializing) initializeChapter(nextChapterId)
        },
        onSelectChapter: (chapterId: number) => {
            dispatch(closeChaptersPanel())
            initializeChapter(chapterId)
        },
        onToggleComments: () => dispatch(toggleCommentsPanelOpen())
    }
}
