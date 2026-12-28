import { combineReducers, configureStore } from '@reduxjs/toolkit'
import notificationsReducer from "@/features/notifications/states/slice"
import profileSettingsNavigationReducer from "@/features/profile-settings/states/navigation.slice"
import { mangaPageReducer } from '../../features/manga/states/manga-page/reducer'
import { homePageReducer } from '../../features/home/states/home-page/reducer'
import adminMangaReducer from "@/features/admin/states/manga.slice"
import adminProfilesReducer from "@/features/admin/states/profiles.slice"
import adminPageReducer from './features/admin-page/adminPageSlice'
import settingsPageReducer from './features/settings-page/slice'
import authProfileCollectionsReducer from '../../features/collection/states/auth-profile-collections-page/slice'
import collectionPageReducer from '../../features/collection/states/collection-page/slice'
import authProfileHistoryPage from "@/features/progress/states/auth-profile-history-page/slice"

import { profilePageReducer } from './features/profile-page/reducer'
import { globalReducer } from '@/features/global/states/reducer'
import { readerReducer } from '@/features/reader/states/reducer'
import { studioPageReducer } from '@/features/studio/states/reducer'
import mangaReducer from "@/features/manga/states/manga/slice"
import { commentsReducer } from "@/features/comment/states/reducer"
import { authReducer } from '@/features/auth/states/reducer'
import searchReducer from "@/features/search/states/slice"
import postsReducer from "@/features/post/states/reducer"

const rootReducers = combineReducers({
  posts: postsReducer,
  notifications: notificationsReducer,
  profileSettingsNavigation: profileSettingsNavigationReducer,
  global: globalReducer,
  auth: authReducer,
  reader: readerReducer,
  studio: studioPageReducer,
  profilePage: profilePageReducer,
  homePage: homePageReducer,
  mangaPage: mangaPageReducer,
  adminPage: adminPageReducer,
  adminManga: adminMangaReducer,
  adminProfiles: adminProfilesReducer,
  settingsPage: settingsPageReducer,
  authProfileCollectionsPage: authProfileCollectionsReducer,
  authProfileHistoryPage: authProfileHistoryPage,
  collectionPage: collectionPageReducer,
  manga: mangaReducer,
  comments: commentsReducer,
  search: searchReducer
})

export const makeStore = () => {
  return configureStore({
    reducer: rootReducers
  })
}

// Infer the type of makeStore
export type AppStore = ReturnType<typeof makeStore>
// Infer the `RootState` and `AppDispatch` types from the store itself
export type RootState = ReturnType<AppStore['getState']>
export type AppDispatch = AppStore['dispatch']
