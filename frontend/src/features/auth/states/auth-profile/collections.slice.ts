import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { collectionsAdapter } from "./collections.adapters";
import { createCollection } from "@/features/collection/states/lib/thunks";
import { profileClientApi } from "@/lib/fetch/features/profile/client.api";

const initialState = collectionsAdapter.getInitialState({
    ui: {
        loadStatus: "idle" as "idle" | "loading" | "loaded" | "failed"
    }
})

export type CollectionState = typeof initialState

export const loadCollections = createAsyncThunk.withTypes<{ state: RootState }>()(
    "authProfileCollections",
    async () => ({ response: await profileClientApi.getCollections() }),
    {
        condition: (_, { getState }) => {
            const status = selectCollectionsLoadStatus(getState())
            return status === "idle" || status === "failed"
        }
    }
)


export const collectionsSlice = createSlice({
    name: "authProfileCollections",
    initialState,
    reducers: {
        setCollections: collectionsAdapter.setAll,
        updateCollection: collectionsAdapter.updateOne,
        deleteCollection: collectionsAdapter.removeOne
    },
    extraReducers: (builder) => (builder
        .addCase(createCollection.fulfilled, (state, action) => {
            const { response } = action.payload

            collectionsAdapter.addOne(state, {
                data: response.data,
            })
        })
        .addCase(loadCollections.pending, (state) => {
            state.ui.loadStatus = "loading"
        })
        .addCase(loadCollections.fulfilled, (state, action) => {
            const {response} = action.payload
            
            collectionsAdapter.setMany(state, response.data.map((collection, idx) => ({
                data: collection,
            })))

            state.ui.loadStatus = "loaded"
        })
        .addCase(loadCollections.rejected, (state) => {
            state.ui.loadStatus = "failed"
        })
    )
})

export const { 
    setCollections,
    updateCollection,
    deleteCollection
} = collectionsSlice.actions

export type RootState = {
    auth: {authProfile: {collections: CollectionState}}
}


export const {
    selectAll: selectAuthProfileCollections
} = collectionsAdapter.getSelectors((state: RootState) => state.auth.authProfile.collections)


export const selectCollectionsLoadStatus = (state: RootState) => state.auth.authProfile.collections.ui.loadStatus

export default collectionsSlice.reducer
