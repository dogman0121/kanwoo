import { render, screen } from "@testing-library/react"
import { createTheme, ThemeProvider } from "@mui/material/styles"
import { Provider } from "react-redux"
import CommentsPanel from "@/features/comment/components/CommentsPanel"
import ReaderChaptersPanel from "@/features/reader/components/ReaderChaptersPanel"
import { setDeviceType } from "@/features/global/states/app/slice"
import { makeStore } from "@/lib/state/store"

jest.mock("@/features/comment/components/ThreadComment", () => ({ __esModule: true, default: () => null }))

describe.each(["light", "dark"] as const)("%s panel surfaces", mode => {
    test.each(["mobile", "desktop"] as const)("%s input and chapter header match the drawer surface", deviceType => {
        const store = makeStore()
        store.dispatch(setDeviceType(deviceType))
        const theme = createTheme({ palette: { mode } })

        render(
            <ThemeProvider theme={theme}>
                <Provider store={store}>
                    <CommentsPanel open commentsIds={[]} hasMore={false} />
                    <ReaderChaptersPanel open onClose={jest.fn()} onSelectChapter={jest.fn()} />
                </Provider>
            </ThemeProvider>
        )

        const inputSurface = screen.getByText("Введите комментарий").closest(".MuiPaper-root")!
        const headerSurface = screen.getByText("Главы").closest(".MuiPaper-root")!

        for (const surface of [inputSurface, headerSurface]) {
            const drawer = surface.closest(".MuiDrawer-paper")!
            expect(surface).not.toBe(drawer)
            const styles = getComputedStyle(surface)
            expect(styles.backgroundColor).not.toBe("rgba(0, 0, 0, 0)")
            expect(styles.backgroundColor).toBe(getComputedStyle(drawer).backgroundColor)
            expect(styles.backgroundImage).toBe(getComputedStyle(drawer).backgroundImage)
            expect((surface as HTMLElement).style.getPropertyValue("--Paper-overlay"))
                .toBe((drawer as HTMLElement).style.getPropertyValue("--Paper-overlay"))
        }
    })
})
