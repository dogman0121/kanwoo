"use client"

import { useCallback, useEffect, useRef, useState } from "react"

export default function useTimer(timeSeconds: number) {
    const [timeRemaining, setTimeRemaining] = useState(timeSeconds)
    
    const timerIdRef = useRef<NodeJS.Timeout | undefined>(undefined)

    const clearTimer = useCallback(() => {
        if (timerIdRef.current) {
            clearInterval(timerIdRef.current)
            timerIdRef.current = undefined
        }
    }, [])

    const restartTimer = useCallback((timeSeconds: number) => {
        clearTimer()

        setTimeRemaining(timeSeconds)

        timerIdRef.current = setInterval(() => {
            setTimeRemaining((prev) => {
                if (prev <= 1) {
                    clearTimer();
                    return 0;
                }
                return prev - 1;
            });
        }, 1000);

    }, [clearTimer])
 
    useEffect(() => {
        restartTimer(timeSeconds);

        return clearTimer;
    }, [clearTimer, restartTimer, timeSeconds])


    return [timeRemaining, restartTimer] as const
}