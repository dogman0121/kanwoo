import { combineReducers } from "redux"
import pageReducer from "./page/slice"

export const profilePageReducer = combineReducers({
    page: pageReducer
})