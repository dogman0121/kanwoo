"use client"

import { createContext } from "react";
import Sections from "../types/search-section";
import SearchSection from "../types/search-section";
import { Manga } from "@/types/manga";
import { Profile } from "@/types/profile";
import { SearchResult } from "../types/search-result.type";

interface SearchContextProps {
    query: string,
    setQuery: (query: string) => void,
    results: SearchResult,
    setResults: (results: SearchResult) => void,
    section: SearchSection,
    setSection: (section: SearchSection) => void,
    filters: Map<string, string[]>,
    setFilters: (filters: Map<string, string[]>) => void,
    topic: string | null,
    setTopic: (topic: string) => void,
    isLoading: boolean,
    hasMore: boolean,
    totalCount: number | null,
    onNext: () => void,
    processEmptyQuery: boolean
}

const SearchContext = createContext<SearchContextProps>({
    query: "",
    setQuery: () => {},
    results: [],
    setResults: () => {},
    section: Sections.MANGA,
    setSection: () => {},
    filters: new Map<string, string[]>(),
    setFilters: () => {},
    topic: null,
    setTopic: () => {},
    isLoading: false,
    hasMore: true,
    totalCount: null, 
    onNext: () => {},
    processEmptyQuery: false
});

export default SearchContext;