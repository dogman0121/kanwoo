import SearchSection from "./types/search-section";

export const searchService = {
    parseParams(params: URLSearchParams){
        let query = "";
        let topic = null;

        let section = SearchSection.MANGA;

        const filters = new Map<string, string[]>();

        for (const [name, val] of params.entries()){
            if (name == "query")
                query = val;
            else if (name == "section")
                section = (val == "manga" ? SearchSection.MANGA : SearchSection.PROFILE)
            else if (name == "topic")
                topic = val
            else {
                const lst = filters.get(name) || [];
                lst.push(val)

                filters.set(name, lst);
            }

        }

        return {query, section, filters, topic};
    },

    compileParams(query: string, section: SearchSection, filters?: Map<string, string[]>, topic?: string | null) {
        const params = new URLSearchParams();

        if (query) params.set("query", query);
        if (topic) params.set("topic", topic)
        
        params.set("section", section);
        
        filters?.forEach((value, key) => {
            value.forEach((option) => {
                params.append(key, option);
            })
        })

        return params;
    },
}