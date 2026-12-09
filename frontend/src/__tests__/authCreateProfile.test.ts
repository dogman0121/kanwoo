import { configureStore } from "@reduxjs/toolkit";
import reducer, { createProfile, setSection } from "@/features/auth/states/auth/slice";
import { AuthSection } from "@/features/auth/types";
import { authClientApi } from "@/features/auth/api/client.api";

jest.mock("@/features/auth/api/client.api", () => ({authClientApi: {createProfile: jest.fn()}}));
beforeEach(() => jest.clearAllMocks());

test("returns the created profile to the panel without storing profiles or navigating", async () => {
    const store = configureStore({reducer});
    store.dispatch(setSection(AuthSection.REGISTER));
    const profile = {id: 2, name: "New profile", slug: "new_profile"};
    jest.mocked(authClientApi.createProfile).mockResolvedValue({data: profile} as never);
    expect((await store.dispatch(createProfile({name: profile.name})).unwrap()).data).toEqual(profile);
    expect(store.getState()).toEqual({ui: {section: AuthSection.REGISTER}});
});

test("a failed creation keeps the section unchanged and rejects for the panel", async () => {
    const store = configureStore({reducer});
    jest.mocked(authClientApi.createProfile).mockRejectedValue("offline");
    await expect(store.dispatch(createProfile({name: "Name"})).unwrap()).rejects.toBe("offline");
    expect(store.getState()).toEqual({ui: {section: AuthSection.LOGIN}});
});
