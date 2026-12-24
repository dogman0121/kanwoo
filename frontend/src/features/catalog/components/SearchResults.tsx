import SearchList from "@/features/search/components/ui/SearchList";
import { Box, Container, Grid, Paper, Typography, useTheme } from "@mui/material";
import MangaResults from "../components/MangaResults";
import Filters from "../components/Filters";
import SearchTopics from "@/features/search/components/SearchTopics";
import { useContext, useEffect } from "react";
import SearchContext from "@/features/search/context/SearchContext";
import SearchSection from "@/features/search/types/search-section";
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks";
import { fetchTopics, selectSearchTopics, selectSearchTopicsLoadingStatus } from "@/features/search/states/slice";
import { CatalogTopic } from "@/features/search/types/catalog-topic.type";

export function Topics() {
    const dispatch = useAppDispatch()
    
    const {searchId, section, topic, setTopic} = useContext(SearchContext)
    const topics = useAppSelector(state => selectSearchTopics(state, searchId))
    const loadingStatus = useAppSelector(state => selectSearchTopicsLoadingStatus(state, searchId))

    const handleChooseTopic = (topic: CatalogTopic | null) => {
        if (!topic)
            setTopic(null)
        else
            setTopic(topic.slug)
    }

    useEffect(() => {
        if (searchId && loadingStatus == "idle")
            dispatch(fetchTopics({searchId: searchId}))

        return () => {}
    }, [loadingStatus, searchId])

    return (
        <SearchTopics 
            value={topic}
            topics={topics}
            onChange={handleChooseTopic}
        />
    )
}

export default function SearchResults() {
    const {section} = useContext(SearchContext)
    
    return (
        <Box
            sx={{
                mt: 1
            }}
        >
            {section == SearchSection.MANGA && (
                <Topics />
            )}
            <SearchList
                infinity
                sx={{
                    mt: 2,
                    pb: 4
                }}
            >
                <MangaResults />
            </SearchList>
        </Box>
    )
}