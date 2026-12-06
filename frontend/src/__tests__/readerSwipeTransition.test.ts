import { act, renderHook } from "@testing-library/react"
import type { PointerEvent, TransitionEvent } from "react"
import useSwipeController from "@/features/reader/readers/horizontal/hooks/controllers/useSwipeController"

function setup() {
    const onTurn = jest.fn()
    const onClick = jest.fn()
    const hook = renderHook(({ slideIndex }) => useSwipeController({
        slideIndex, hasPrevPage: true, hasNextPage: true,
        onTurn, onClick, onInteractionStart: jest.fn(), onInteractionEnd: jest.fn()
    }), { initialProps: { slideIndex: 0 } })
    const track = document.createElement("div")
    track.style.transitionDuration = "0ms"
    const playground = document.createElement("div")
    Object.defineProperty(playground, "clientWidth", { value: 1000 })
    jest.spyOn(playground, "getBoundingClientRect").mockReturnValue({ left: 0, width: 1000 } as DOMRect)
    hook.result.current.swipeableRef.current = track
    hook.result.current.playgroundRef.current = playground
    hook.rerender({ slideIndex: 5 })
    const event = (x: number) => ({
        button: 0, pointerId: 1, clientX: x, clientY: 0,
        target: playground, currentTarget: playground
    }) as unknown as PointerEvent<HTMLElement>
    const transitionEnd = (target = track, propertyName = "transform") => act(() => {
        hook.result.current.pointerHandlers.onTransitionEnd({ target, propertyName } as unknown as TransitionEvent<HTMLElement>)
    })
    return { ...hook, track, event, onTurn, onClick, transitionEnd }
}

test("restoring and changing the current page do not enable a transition", () => {
    const { rerender, track } = setup()
    expect(track.style.transitionDuration).toBe("0ms")
    rerender({ slideIndex: 6 })
    expect(track.style.transitionDuration).toBe("0ms")
})

test.each([100, 500, 900])("clicking at %s does not enable a transition", x => {
    const { result, track, event, rerender } = setup()
    act(() => result.current.pointerHandlers.onPointerDown(event(x)))
    act(() => result.current.pointerHandlers.onPointerUp(event(x)))
    if (x !== 500) rerender({ slideIndex: x < 500 ? 4 : 6 })
    expect(track.style.transitionDuration).toBe("0ms")
})

test.each([10, 500])("only finishing a drag of %spx enables a transition", distance => {
    const { result, track, event, onTurn, rerender, transitionEnd } = setup()
    act(() => result.current.pointerHandlers.onPointerDown(event(600)))
    act(() => result.current.pointerHandlers.onPointerMove(event(600 - distance)))
    expect(track.style.transitionDuration).toBe("0ms")
    act(() => result.current.pointerHandlers.onPointerUp(event(600 - distance)))
    expect(track.style.transitionDuration).toBe("300ms")
    if (distance === 500) {
        expect(onTurn).toHaveBeenCalledWith("next")
        rerender({ slideIndex: 6 })
        expect(track.style.transitionDuration).toBe("300ms")
    } else {
        expect(onTurn).not.toHaveBeenCalled()
    }
    transitionEnd(document.createElement("img"))
    transitionEnd(track, "opacity")
    expect(track.style.transitionDuration).toBe("300ms")
    transitionEnd()
    expect(track.style.transitionDuration).toBe("0ms")
    rerender({ slideIndex: 7 })
    expect(track.style.transitionDuration).toBe("0ms")
})

test("a new gesture disables the preceding swipe completion transition", () => {
    const { result, track, event } = setup()
    act(() => result.current.pointerHandlers.onPointerDown(event(600)))
    act(() => result.current.pointerHandlers.onPointerMove(event(590)))
    act(() => result.current.pointerHandlers.onPointerUp(event(590)))
    expect(track.style.transitionDuration).toBe("300ms")
    act(() => result.current.pointerHandlers.onPointerDown(event(600)))
    expect(track.style.transitionDuration).toBe("0ms")
})
