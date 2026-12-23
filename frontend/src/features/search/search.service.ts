import SearchSection from "./types/search-section";

export const searchService = {
    parseParams(params: URLSearchParams){
        let query = "";

        let section = SearchSection.MANGA;

        const filters = new Map<string, string[]>();

        for (const [name, val] of params.entries()){
            if (name == "query")
                query = val;
            else if (name == "section")
                section = (val == "manga" ? SearchSection.MANGA : SearchSection.PROFILE)
            else {
                const lst = filters.get(name) || [];
                lst.push(val)

                filters.set(name, lst);
            }

        }

        return {query: query, section: section, filters: filters};
    },

    compileParams(query: string, section: SearchSection, filters?: Map<string, string[]>) {
        const params = new URLSearchParams();

        if (query) params.set("query", query);
        
        params.set("section", section);
        
        filters?.forEach((value, key) => {
            value.forEach((option) => {
                params.append(key, option);
            })
        })

        return params;
    },
}