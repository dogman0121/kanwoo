import { useAppDispatch } from "@/lib/state/hooks";
import { useEffect, useRef, useState } from "react";
import { v4 } from "uuid";
import { destroy, initialize } from "./states/slice";

export default function useSearchId() {
    const dispatch = useAppDispatch()

    const [searchId, setSearchId] = useState<string | null>(null)

    useEffect(() => {
        const id = v4()

        dispatch(initialize(id))

        setSearchId(id)

        return () => {
            dispatch(destroy(id))
        }
    }, [])

    return {
        searchId: searchId
    }
}