import { useEffect } from "react"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { selectAutoScrollEnabled, setNavOpen, startAutoScroll, stopAutoScroll } from "../states/ui/slice"

export default function useToggleAutoScrollOnSpace(available: boolean) {
    const dispatch = useAppDispatch()
    const autoScrollEnabled = useAppSelector(selectAutoScrollEnabled)

    useEffect(() => {
        if (!available) return

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key !== " " || event.defaultPrevented || event.isComposing ||
                event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return

            const target = event.target
            if (target instanceof HTMLElement && (target.isContentEditable ||
                target.closest("input, textarea, select, button, a[href], [role='button'], [role='slider']"))) return

            event.preventDefault()
            if (event.repeat) return

            if (autoScrollEnabled) {
                dispatch(stopAutoScroll())
                dispatch(setNavOpen(true))
            } else {
                dispatch(startAutoScroll())
            }
        }

        window.addEventListener("keydown", handleKeyDown)
        return () => window.removeEventListener("keydown", handleKeyDown)
    }, [autoScrollEnabled, available, dispatch])
}
