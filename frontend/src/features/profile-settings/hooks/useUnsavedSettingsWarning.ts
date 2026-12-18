import { useEffect } from "react"

export default function useUnsavedSettingsWarning(isDirty: boolean) {
    useEffect(() => {
        if (!isDirty) return

        function warnBeforeUnload(event: BeforeUnloadEvent) {
            event.preventDefault()
            event.returnValue = true
        }

        function warnBeforeNavigation(event: MouseEvent) {
            if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return
            const link = event.target instanceof Element && event.target.closest("a")
            if (link && link.target !== "_blank" && link.href !== location.href &&
                !window.confirm("Выйти без сохранения изменений?")) {
                event.preventDefault()
                event.stopPropagation()
            }
        }

        window.addEventListener("beforeunload", warnBeforeUnload)
        document.addEventListener("click", warnBeforeNavigation, true)
        return () => {
            window.removeEventListener("beforeunload", warnBeforeUnload)
            document.removeEventListener("click", warnBeforeNavigation, true)
        }
    }, [isDirty])
}
