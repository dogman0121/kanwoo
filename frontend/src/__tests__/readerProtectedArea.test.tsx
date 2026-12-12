import { fireEvent, render, screen } from "@testing-library/react"
import ClickProtectContainer from "@/features/reader/components/ui/ClickProtectContainer"
import useSwipeController from "@/features/reader/readers/horizontal/hooks/controllers/useSwipeController"
import useScrollController from "@/features/reader/readers/vertical/hooks/controllers/useScrollController"

test("vertical reader ignores protected clicks while nested React handlers still run", () => {
    const onClick = jest.fn()
    const onButtonClick = jest.fn()
    function Screen() {
        const { playgroundRef } = useScrollController({ chapters: [], readerInitialized: false, readingProcent: 0, onClick })
        return <section ref={playgroundRef}>
            <span>Page</span>
            <ClickProtectContainer>
                <button onClick={onButtonClick}><span>Open comments</span></button>
                <span>Comment text</span>
            </ClickProtectContainer>
        </section>
    }
    render(<Screen />)
    fireEvent.click(screen.getByText("Open comments"))
    fireEvent.click(screen.getByText("Comment text"))
    expect(onButtonClick).toHaveBeenCalledTimes(1)
    expect(onClick).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText("Page"))
    expect(onClick).toHaveBeenCalledTimes(1)
})

test("horizontal reader ignores taps and drags starting inside the protected area", () => {
    const onTurn = jest.fn()
    const onClick = jest.fn()
    const onInteractionStart = jest.fn()
    const onButtonClick = jest.fn()
    function Screen() {
        const { playgroundRef, pointerHandlers } = useSwipeController({
            slideIndex: 0, hasPrevPage: true, hasNextPage: true,
            onTurn, onClick, onInteractionStart, onInteractionEnd: jest.fn()
        })
        return <section ref={playgroundRef} {...pointerHandlers} data-testid="screen">
            <ClickProtectContainer>
                <button onClick={onButtonClick}><span>Open comments</span></button>
                <span>Comment text</span>
            </ClickProtectContainer>
        </section>
    }
    render(<Screen />)
    const playground = screen.getByTestId("screen")
    Object.defineProperty(playground, "clientWidth", { value: 1000 })
    jest.spyOn(playground, "getBoundingClientRect").mockReturnValue({ left: 0, width: 1000 } as DOMRect)
    // jsdom has no PointerEvent constructor; expose the pointer coordinates explicitly.
    const pointer = (target: HTMLElement, type: string, x: number) => {
        const event = new Event(type, { bubbles: true })
        Object.assign(event, { button: 0, pointerId: 1, clientX: x, clientY: 0 })
        fireEvent(target, event)
    }
    for (const text of ["Open comments", "Comment text"]) {
        const target = screen.getByText(text)
        pointer(target, "pointerdown", 900)
        pointer(target, "pointerup", 900)
        pointer(target, "pointerdown", 900)
        pointer(playground, "pointermove", 100)
        pointer(playground, "pointerup", 100)
    }
    fireEvent.click(screen.getByText("Open comments"))
    expect(onButtonClick).toHaveBeenCalledTimes(1)
    expect(onTurn).not.toHaveBeenCalled()
    expect(onClick).not.toHaveBeenCalled()
    expect(onInteractionStart).not.toHaveBeenCalled()

    pointer(playground, "pointerdown", 900)
    pointer(playground, "pointerup", 900)
    expect(onTurn).toHaveBeenCalledWith("next")
})
