import { clientFetch } from "@/lib/fetch/client-fetch.util";
import SearchSection from "../types/search-section";
import { MangaShort } from "@/features/manga/types";
import { PagePagination } from "@/lib/fetch/api-response.types";
import { searchService } from "../search.service";
import { CatalogTopic } from "../types/catalog-topic.type";

export const searchClientAPI = {

    search(
        query: string, 
        section: SearchSection, 
        filters: Map<string, string[]>, 
        topic: string | null,
        page: number, 
        perPage: number,
    ) {
        const params = searchService.compileParams(query, section, filters, topic);
        params.set("page", page.toString())
        params.set("per_page", perPage.toString())

        if (topic)
            params.set("topic", topic)

        return clientFetch.get<MangaShort[], null, null, PagePagination>("/search?" + new URLSearchParams(params).toString())
    },

    fetchTopics() {
        return clientFetch.get<CatalogTopic[]>("/collections/catalog-topics")
    }

    
    
}