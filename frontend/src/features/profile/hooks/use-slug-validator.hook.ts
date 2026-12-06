"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import promiseDebounce from "@/lib/promise-debounce.util"
import { useAppDispatch } from "@/lib/state/hooks"
import { checkProfileSlug } from "../states/slug-validation.thunk"

export enum SlugInvalidReason {
    MORE_THAN_MAX_LENGTH,
    CONTAINS_UNALLOWED_SYMBOLS,
    ALREADY_TAKEN
}

interface SlugValidationResult {
    isValid: boolean
    invalidReason: SlugInvalidReason | null
}

export default function useSlugValidator(defaultValue?: string) {
    const dispatch = useAppDispatch()

    const [validating, setValidating] = useState(false)
    const [isValid, setIsValid] = useState(true)
    const [invalidReason, setInvalidReason] = useState<SlugInvalidReason | null>(null)

    const validationVersion = useRef(0)

    const checkSlug = useCallback(async (slug: string): Promise<SlugValidationResult> => {
        if (slug === defaultValue) {
            return {isValid: true, invalidReason: null}
        }

        if (slug.length > 32) {
            return {isValid: false, invalidReason: SlugInvalidReason.MORE_THAN_MAX_LENGTH}
        }

        if (!/^[a-z0-9_]+$/.test(slug)) {
            return {isValid: false, invalidReason: SlugInvalidReason.CONTAINS_UNALLOWED_SYMBOLS}
        }

        const available = await dispatch(checkProfileSlug(slug)).unwrap()

        return {
            isValid: available,
            invalidReason: available ? null : SlugInvalidReason.ALREADY_TAKEN
        }
    }, [defaultValue, dispatch])

    const debouncedValidateSlug = useMemo(() => {
        return promiseDebounce(checkSlug, 500)
    }, [checkSlug])

    useEffect(() => {
        return () => {
            // Завершившийся запрос больше не должен обновлять состояние этого хука.
            validationVersion.current += 1
            debouncedValidateSlug.cancel()
        }
    }, [debouncedValidateSlug])

    const validate = useCallback(async (slug: string): Promise<boolean> => {
        const currentVersion = ++validationVersion.current

        setValidating(true)

        try {
            const result = await debouncedValidateSlug(slug)

            if (currentVersion === validationVersion.current) {
                setIsValid(result.isValid)
                setInvalidReason(result.invalidReason)
            }

            return result.isValid
        } catch {
            // Старые потребители могут не ожидать Promise: ошибка не должна остаться необработанной.
            if (currentVersion === validationVersion.current) {
                setIsValid(false)
                setInvalidReason(null)
            }

            return false
        } finally {
            if (currentVersion === validationVersion.current) {
                setValidating(false)
            }
        }
    }, [debouncedValidateSlug])

    return {
        validating,
        validate,
        isValid,
        invalidReason: isValid ? null : invalidReason
    }
}
