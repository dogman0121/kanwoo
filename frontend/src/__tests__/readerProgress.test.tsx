import { act, render, screen } from "@testing-library/react"
import { Provider, useSelector } from "react-redux"
import { makeStore } from "@/lib/state/store"
import ReaderComposer from "@/features/reader/readers/ReaderComposer"
import { selectReadingSettings } from "@/features/reader/states/reading-settings/selectors"
import { setPageNumbers } from "@/features/reader/states/reading-settings/slice"

function ReaderWithProgress() {
    const { pageNumbers } = useSelector(selectReadingSettings)

    return (
        <ReaderComposer
            progressBarDisabled={!pageNumbers}
            progressBar={<span>Reading progress</span>}
            screen={<article>Chapter content</article>}
        />
    )
}

test("the progress preference controls the composer indicator without hiding the chapter", () => {
    const store = makeStore()
    render(<Provider store={store}><ReaderWithProgress /></Provider>)

    expect(screen.queryByText("Reading progress")).toBeNull()

    act(() => { store.dispatch(setPageNumbers(true)) })
    expect(screen.getByText("Reading progress")).toBeTruthy()

    act(() => { store.dispatch(setPageNumbers(false)) })
    expect(screen.queryByText("Reading progress")).toBeNull()
    expect(screen.getByText("Chapter content")).toBeTruthy()
})
