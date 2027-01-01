import { serverFetch } from "@/lib/fetch/server-fetch.util";
import { GetHomeContext, GetHomeData } from "./types";

export const homeServerAPI = {
    getHomeMap: async () => serverFetch.get<GetHomeData, null, GetHomeContext>('/home')
}