import { combineReducers } from "redux";

import uiReducer from "./ui/slice"
import readerReaderReducer from "./reader/slice"
import readingSettingsReducer from "./reading-settings/slice"
import commentsReducer from "./comments/slice"
import chaptersReducer from "./chapters/slice"

export const readerReducer = combineReducers({
    ui: uiReducer,
    reader: readerReaderReducer,
    settings: readingSettingsReducer,
    comments: commentsReducer,
    chapters: chaptersReducer
})
