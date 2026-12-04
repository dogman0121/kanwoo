"use client"

import { useLayoutEffect, useRef } from "react"
import type { PointerEvent } from "react"
import { SwipeAnimation } from "../../animations/swipeAnimation"

export default function useSwipeController({
    slideIndex,
    hasPrevPage,
    hasNextPage,
    onTurn,
    onClick,
    onInteractionStart,
    onInteractionEnd
}: {
    slideIndex: number
    hasPrevPage: boolean
    hasNextPage: boolean
    onTurn: (direction: "prev" | "next") => void
    onClick: () => void
    onInteractionStart: () => void
    onInteractionEnd: () => void
}) {
    const playgroundRef = useRef<HTMLElement | null>(null)
    const swipeableRef = useRef<HTMLElement | null>(null)
    const animation = useRef(new SwipeAnimation())
    const pointer = useRef<number | null>(null)
    const moved = useRef(false)
    const slideDisplayed = useRef(false)

    const renderTranslation = (translation: number, animate: boolean) => {
        const element = swipeableRef.current
        if (!element) return
        element.style.transitionDuration = animate ? "300ms" : "0ms"
        element.style.transform = `translate3d(calc(${translation / 100} * var(--page-width)), 0, 0)`
    }

    useLayoutEffect(() => {
        animation.current.setTranslation(-100 * slideIndex)
        renderTranslation(-100 * slideIndex, slideDisplayed.current && pointer.current === null)
        slideDisplayed.current = true
    }, [slideIndex])

    const onPointerDown = (event: PointerEvent<HTMLElement>) => {
        if (event.button !== 0 || pointer.current !== null ||
            (event.target instanceof Element && event.target.closest("button, a, input, textarea, select, [role='button']"))) return
        const width = event.currentTarget.clientWidth
        if (!width) return

        pointer.current = event.pointerId
        moved.current = false
        animation.current.setScreenWidth(width)
        animation.current.setPrevSlideAvailable(hasPrevPage)
        animation.current.setNextSlideAvailable(hasNextPage)
        animation.current.start({ x: event.clientX, y: event.clientY })
        event.currentTarget.setPointerCapture?.(event.pointerId)
        onInteractionStart()
    }
    const onPointerMove = (event: PointerEvent<HTMLElement>) => {
        if (pointer.current !== event.pointerId) return
        moved.current ||= event.clientX !== animation.current.startCords?.x
        const { translate } = animation.current.process({ x: event.clientX, y: event.clientY })
        renderTranslation(translate, false)
    }
    const finish = (event: PointerEvent<HTMLElement>) => {
        if (pointer.current !== event.pointerId) return false
        pointer.current = null
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId)
        }
        renderTranslation(-100 * slideIndex, true)
        onInteractionEnd()
        return true
    }
    const onPointerUp = (event: PointerEvent<HTMLElement>) => {
        if (!finish(event)) return
        if (moved.current) {
            const { direction, swiped } = animation.current.end()
            animation.current.setTranslation(-100 * slideIndex)
            if (swiped) onTurn(direction)
            return
        }

        const { left, width } = event.currentTarget.getBoundingClientRect()
        const position = (event.clientX - left) / width
        if (position < 0.33) onTurn("prev")
        else if (position > 0.66) onTurn("next")
        else onClick()
    }

    return {
        playgroundRef,
        swipeableRef,
        pointerHandlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: finish, onLostPointerCapture: finish }
    }
}
