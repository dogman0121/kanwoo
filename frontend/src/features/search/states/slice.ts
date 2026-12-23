import { Manga } from "@/features/manga/types";
import { createAsyncThunk, createEntityAdapter, createSlice, EntityStateAdapter, PayloadAction } from "@reduxjs/toolkit";
import { v4 } from "uuid";
import { searchClientAPI } from "../api/client.api";
import { SearchResult } from "../types/search-result.type";
import SearchSection from "../types/search-section";
import { act } from "react";


interface SearchState {
    id: string,
    requestId: string,
    results: SearchResult
}

const searchAdapter = createEntityAdapter({
    selectId: (state: SearchState) => state.id
})

const initialState = searchAdapter.getInitialState()

type SearchAdapterState = typeof initialState

export const search = createAsyncThunk(
    "search_slice/search",
    async (data: {
        searchId: string,
        query: string,
        section: SearchSection,
        filters: Map<string, string[]>,
        topic: string | null,
        page: number,
        perPage: number,
        cleanBeforeRequest: boolean
    }) => {
        const {query, section, filters, page, perPage, topic} = data

        const response = await searchClientAPI.search(
            query,
            section,
            filters,
            topic,
            page, 
            perPage,
        )

        return { response }
    }
)

const getSearchStateOrError = (state: SearchAdapterState, searchId: string) => {
    const searchState = state.entities[searchId]
    if (!searchState)
        throw new Error("Search object is not initialized.")
    return searchState
}

const searchSlice = createSlice({
    name: "search_slice",
    initialState,
    reducers: {
        setResults: (state, action: PayloadAction<{searchId: string, results: SearchResult}>) => {
            const {searchId, results} = action.payload

            const searchState = getSearchStateOrError(state, searchId)

            searchState.results = results
        },
        resetResults: (state, action: PayloadAction<string>) => {
            const searchId = action.payload

            const searchState = getSearchStateOrError(state, searchId)

            searchState.results = []
        },
        initialize: (state, searchId: PayloadAction<string>) => {
            searchAdapter.addOne(state, {
                id: searchId.payload,
                requestId: "",
                results: []
            })
        },
        destroy: (state: SearchAdapterState, searchId: PayloadAction<string>) => {
            searchAdapter.removeOne(state, searchId.payload)
        }
    },
    extraReducers: (builder) => (builder
        .addCase(search.pending, (state, action) => {
            const {searchId} = action.meta.arg
            const requestId = action.meta.requestId

            const searchState = getSearchStateOrError(state, searchId)

            searchState.requestId = requestId
        })
        .addCase(search.fulfilled, (state, action) => {
            const {searchId, cleanBeforeRequest} = action.meta.arg
            const {response} = action.payload
            const requestId = action.meta.requestId

            const searchState = getSearchStateOrError(state, searchId)

            if (searchState.requestId != requestId)
                return

            console.log(cleanBeforeRequest)
            if (cleanBeforeRequest) {
                searchState.results = response.data
            } else {
                searchState.results = [...searchState.results, ...response.data]
            }
        })
    )
})

type RootState = {
    search: SearchAdapterState
}

export const selectResults = (state: RootState, searchId: string | null) => {
    if (!searchId)
        return []

    const searchState = getSearchStateOrError(state.search, searchId)

    return searchState.results
}

export const {
    setResults,
    resetResults,
    initialize,
    destroy
} = searchSlice.actions

export default searchSlice.reducer