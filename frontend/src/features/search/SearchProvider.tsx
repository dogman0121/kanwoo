"use client"

import { useEffect, useState, useRef, useCallback } from "react";
import SearchContext from "./context/SearchContext";
import SearchSection from "./types/search-section";
import { usePagePagination } from "@/lib/use-page-pagination";
import { debounce, has } from "lodash";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import useSearchId from "./useSearchId";
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks";
import { resetResults, search, selectResults, setResults } from "./states/slice";
import { searchService } from "./search.service";
import { SearchResult } from "./types/search-result.type";


function SearchProvider({ 
    children, 
    processEmptyQuery = false,
    fromSearchParams = false,
    infiniteScrollDisabled = false // Если отключена автопрогрузка
}: { 
    children: React.ReactNode, 
    processEmptyQuery?: boolean,
    fromSearchParams?: boolean,
    infiniteScrollDisabled?: boolean
}) {
    const dispatch = useAppDispatch()

    const pathName = usePathname()
    const searchParams  = useSearchParams()
    const { searchId } = useSearchId()

    const results = useAppSelector((state) => selectResults(state, searchId))

    const {
        page,
        setPage,
        perPage,
        totalCount,
        hasMore,
        setTotalCount,
        setResultsLength,
        reset
    } = usePagePagination<SearchResult>({initialPage: 1, perPage: 20})

    const [query, setQuery] = useState<string>("");
    const [section, setSection] = useState<SearchSection>(SearchSection.MANGA);
    const [filters, setFilters] = useState<Map<string, string[]>>(new Map<string, string[]>());
    const [topic, setTopic] = useState<string | null>(null)
    const [loading, setIsLoading] = useState(false)
    
    const initializedRef = useRef(false);
    const firstFetchProtectRef = useRef(false)
    const loadingRef = useRef(false)

    const _setResults = useCallback((result: SearchResult) => {
        if (!searchId) return

        dispatch(setResults({searchId: searchId, results: result}))
    }, [searchId, dispatch, setResults])

    const loadResults = useCallback(async (
        query: string,
        filters: Map<string, string[]>,
        section: SearchSection,
        topic: string | null,
        page: number, 
        perPage: number, 
        hasMore: boolean,
        cleanBeforeRequest: boolean // Очищать список результатов перед запросом или нет
    ) => {
        if (loadingRef.current) return
        if (!hasMore) return;
        if (!searchId) return;

        setIsLoading(true)
        loadingRef.current = true;

        try {
            const { response } = await dispatch(search({
                searchId,
                query, 
                section, 
                filters, 
                topic,
                page, 
                perPage,
                cleanBeforeRequest
            })).unwrap()

            setPage(page + 1);
            setResultsLength((prev) => prev + response.data.length)
            if (response.pagination) setTotalCount(response.pagination.total_count);
        } finally {
            loadingRef.current = false
            setIsLoading(false)
        }
    }, [searchId, setResultsLength, setPage, setTotalCount, setIsLoading]);


    const onLoadNextResults = () => {
        loadResults(
            query,
            filters,
            section,
            topic,
            page,
            perPage,
            hasMore,
            false
        )
    }

    const debouncedLoadResults = useCallback(debounce(async (query, section, filters, topic) => {
        if (!searchId) return
        if (fromSearchParams) {
            const currentParams = new URLSearchParams(searchParams.toString())
            
            const compiledParams = searchService.compileParams(query, section, filters, topic)

            for(const key in compiledParams.keys){
                currentParams.delete(key)
            }

            compiledParams.forEach((val, key) => {
                currentParams.append(key, val)
            })

            window.history.replaceState({}, "", pathName + "?" + compiledParams.toString())
        }

        dispatch(resetResults(searchId))
        reset()
        // Проходим, даже если нет infiniteScroll, который сам инициализирует прогрузку
        if (infiniteScrollDisabled && (query != "" || processEmptyQuery)) {
            await loadResults(
                query, filters, section, topic,
                1, 20, true, true
            )
        }
    }, 500), [searchId])


    useEffect(() => {
        // console.log(debouncedLoadResults, fromSearchParams, query, section, filters, initialized)
        if (!searchId) return

        if (!initializedRef.current && fromSearchParams) {
            const {query, section, filters, topic} = searchService.parseParams(searchParams)

            setQuery(query)
            setSection(section)
            setFilters(filters)
            setTopic(topic)

            initializedRef.current = true
            firstFetchProtectRef.current = true
            return () => {}
        }

        if (firstFetchProtectRef.current) {
            firstFetchProtectRef.current = false
            return
        }

        debouncedLoadResults(query, section, filters, topic)

    }, [searchId, debouncedLoadResults, fromSearchParams, query, section, filters, topic])

    return (
        <SearchContext.Provider
            value={{
                searchId: searchId,
                query: query,
                setQuery: setQuery,
                section: section,
                setSection: setSection,
                results: results,
                setResults: _setResults,
                filters: filters,
                setFilters: setFilters,
                topic: topic,
                setTopic: setTopic,
                isLoading: loading,
                hasMore: hasMore,
                totalCount: totalCount,
                onNext: onLoadNextResults,
                processEmptyQuery: processEmptyQuery ? true : false
            }}
        >
            { children }
        </SearchContext.Provider>
    )
}

export default SearchProvider;