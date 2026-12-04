import { useEffect } from "react"

export default function useToggleAutoScrollOnSpace(available: boolean, onToggle: () => void) {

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

            onToggle()
        }

        window.addEventListener("keydown", handleKeyDown)
        return () => window.removeEventListener("keydown", handleKeyDown)
    }, [available, onToggle])
}
