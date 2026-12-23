import { useState } from "react";

interface UsePagePaginationOptions {
    perPage?: number;
    initialPage?: number;
}

interface UsePagePaginationResult<T> {
    results: T[];
    setResults: React.Dispatch<React.SetStateAction<T[]>>;
    page: number;
    setPage: React.Dispatch<React.SetStateAction<number>>;
    perPage: number;
    totalCount: number | null;
    setTotalCount: React.Dispatch<React.SetStateAction<number | null>>,
    resultsLength: number,
    setResultsLength: React.Dispatch<React.SetStateAction<number>>,
    hasMore: boolean;
    reset: () => void;
}

export function usePagePagination<T>({
    perPage = 20,
    initialPage = 1,
}: UsePagePaginationOptions = {}): UsePagePaginationResult<T> {
    const [results, setResults] = useState<T[]>([]);
    const [page, setPage] = useState(initialPage);
    const [totalCount, setTotalCount] = useState<number | null>(null);
    const [resultsLength, setResultsLength] = useState(0)

    const hasMore = totalCount !== null ? resultsLength < totalCount : true;

    const reset = () => {
        setResults([]);
        setPage(initialPage);
        setTotalCount(null);
    };

    return {
        results,
        setResults,
        page,
        setPage,
        perPage,
        totalCount,
        setTotalCount,
        hasMore,
        reset,
        resultsLength, 
        setResultsLength
    };
}


interface UseCursorPaginationOptions {
    perPage?: number;
    lastId?: number;
}

interface UseCursorPaginationResult<T> {
    results: T[];
    setResults: React.Dispatch<React.SetStateAction<T[]>>;
    lastId: number;
    setLastId: React.Dispatch<React.SetStateAction<number>>;
    perPage: number;
    totalCount: number | null;
    setTotalCount: React.Dispatch<React.SetStateAction<number | null>>;
    hasMore: boolean;
    reset: () => void;
}


export function useCursorPagination<T>({
    perPage = 20
}: UseCursorPaginationOptions = {}): UseCursorPaginationResult<T> {
    const [results, setResults] = useState<T[]>([]);
    const [lastId, setLastId] = useState<number>(0);
    const [totalCount, setTotalCount] = useState<number | null>(null);

    const hasMore = totalCount !== null ? results.length < totalCount : true;

    const reset = () => {
        setResults([]);
        setLastId(lastId);
        setTotalCount(null);
    };

    return {
        results,
        setResults,
        lastId,
        setLastId,
        perPage,
        totalCount,
        setTotalCount,
        hasMore,
        reset,
    };
}