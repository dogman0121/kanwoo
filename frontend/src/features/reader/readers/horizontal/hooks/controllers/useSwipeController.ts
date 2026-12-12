"use client"

import { useLayoutEffect, useRef } from "react"
import type { PointerEvent, TransitionEvent } from "react"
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

    function disableSwipeTransition() {
        if (swipeableRef.current) swipeableRef.current.style.transitionDuration = "0ms"
    }

    function renderTranslation(translation: number) {
        const element = swipeableRef.current
        if (!element) return
        element.style.transform = `translate3d(calc(${translation / 100} * var(--page-width)), 0, 0)`
    }

    function animateSwipeCompletion(translation: number) {
        const element = swipeableRef.current
        if (!element) return
        const previousTransform = element.style.transform
        element.style.transitionDuration = "300ms"
        renderTranslation(translation)
        if (element.style.transform === previousTransform) disableSwipeTransition()
    }

    useLayoutEffect(() => {
        animation.current.setTranslation(-100 * slideIndex)
        renderTranslation(-100 * slideIndex)
    }, [slideIndex])

    const onTransitionEnd = (event: TransitionEvent<HTMLElement>) => {
        if (event.target === swipeableRef.current && event.propertyName === "transform") {
            disableSwipeTransition()
        }
    }

    const onPointerDown = (event: PointerEvent<HTMLElement>) => {
        if (event.button !== 0 || pointer.current !== null ||
            (event.target instanceof Element && event.target.closest("button, a, input, textarea, select, [role='button'], [data-reader-ignore-gestures]"))) return
        const width = event.currentTarget.clientWidth
        if (!width) return

        pointer.current = event.pointerId
        moved.current = false
        disableSwipeTransition()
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
        renderTranslation(translate)
    }
    const finish = (event: PointerEvent<HTMLElement>, translation = -100 * slideIndex) => {
        if (pointer.current !== event.pointerId) return false
        pointer.current = null
        if (event.currentTarget.hasPointerCapture?.(event.pointerId)) {
            event.currentTarget.releasePointerCapture(event.pointerId)
        }
        if (moved.current) animateSwipeCompletion(translation)
        else renderTranslation(translation)
        onInteractionEnd()
        return true
    }
    const onPointerUp = (event: PointerEvent<HTMLElement>) => {
        if (pointer.current !== event.pointerId) return
        if (moved.current) {
            const { direction, swiped, translate } = animation.current.end()
            finish(event, translate)
            animation.current.setTranslation(-100 * slideIndex)
            if (swiped) onTurn(direction)
            return
        }

        finish(event)
        const { left, width } = event.currentTarget.getBoundingClientRect()
        const position = (event.clientX - left) / width
        if (position < 0.33) onTurn("prev")
        else if (position > 0.66) onTurn("next")
        else onClick()
    }

    return {
        playgroundRef,
        swipeableRef,
        pointerHandlers: {
            onPointerDown, onPointerMove, onPointerUp,
            onPointerCancel: (event: PointerEvent<HTMLElement>) => finish(event),
            onLostPointerCapture: (event: PointerEvent<HTMLElement>) => finish(event),
            onTransitionEnd, onTransitionCancel: onTransitionEnd
        }
    }
}
