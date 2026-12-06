import { configureStore } from "@reduxjs/toolkit"
import reducer, { createProfile, setProfiles, setSection } from "@/features/auth/states/auth/slice"
import { AuthSection } from "@/features/auth/types"
import { authClientApi } from "@/features/auth/api/client.api"
import type { AuthProfile } from "@/types/profile"

jest.mock("@/features/auth/api/client.api", () => ({
    authClientApi: {createProfile: jest.fn()}
}))

const createdProfile: AuthProfile = {
    id: 2,
    name: "Новый профиль",
    slug: "new_profile",
    avatar: "",
    about: "",
    links: [],
    unread_notifications_count: 0,
    subscribers_count: 0,
    role: 1,
    is_verified: false,
    created_at: "2026-12-06"
}

const existingProfile: AuthProfile = {
    ...createdProfile,
    id: 1,
    name: "Существующий профиль",
    slug: "existing"
}

beforeEach(() => {
    jest.clearAllMocks()
})

test.each([
    {profiles: []},
    {profiles: [existingProfile]}
])("adds the created profile while preserving profiles $profiles and opens selection", async ({profiles}) => {
    const store = configureStore({reducer})
    store.dispatch(setProfiles(profiles))
    store.dispatch(setSection(AuthSection.CREATE_PROFILE))

    jest.mocked(authClientApi.createProfile).mockResolvedValue({data: createdProfile} as never)

    await store.dispatch(createProfile({name: createdProfile.name, slug: createdProfile.slug})).unwrap()

    expect(store.getState().profiles).toEqual([...profiles, createdProfile])
    expect(store.getState().ui.section).toBe(AuthSection.CHOOSE_PROFILE)
})

test("keeps profiles and the current section when creation fails", async () => {
    const store = configureStore({reducer})
    store.dispatch(setProfiles([existingProfile]))
    store.dispatch(setSection(AuthSection.CREATE_PROFILE))

    jest.mocked(authClientApi.createProfile).mockRejectedValue("offline")

    const action = await store.dispatch(createProfile({name: createdProfile.name, slug: createdProfile.slug}))

    expect(createProfile.rejected.match(action)).toBe(true)
    expect(store.getState().profiles).toEqual([existingProfile])
    expect(store.getState().ui.section).toBe(AuthSection.CREATE_PROFILE)
})
