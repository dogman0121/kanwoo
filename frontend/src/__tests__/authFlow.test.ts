import { configureStore } from "@reduxjs/toolkit";
import reducer, { initialize, login, loginWithYandex, register, getResetPasswordCode, verifyResetPasswordCode, resetPassword, setSection } from "@/features/auth/states/auth/slice";
import { AuthSection } from "@/features/auth/types";
import { authClientApi } from "@/features/auth/api/client.api";
import { authApiConfig } from "@/features/auth/api/routes";

jest.mock("@/features/auth/api/client.api", () => ({authClientApi: {
    login: jest.fn(), loginWithYandex: jest.fn(), register: jest.fn(),
    requestResetPasswordCode: jest.fn(), verifyResetPasswordCode: jest.fn(), resetPassword: jest.fn()
}}));
beforeEach(() => jest.clearAllMocks());

test("authentication requests return profiles without storing them or changing sections", async () => {
    const store = configureStore({reducer});
    store.dispatch(setSection(AuthSection.REGISTER));
    const response = {data: [{id: 7}], metadata: {created: false}};
    jest.mocked(authClientApi.login).mockResolvedValue(response as never);
    jest.mocked(authClientApi.loginWithYandex).mockResolvedValue(response as never);
    jest.mocked(authClientApi.register).mockResolvedValue(response as never);
    expect((await store.dispatch(login({email: "reader@example.com", password: "password"})).unwrap()).response).toEqual(response);
    expect((await store.dispatch(loginWithYandex({accessToken: "oauth", expiresIn: "", extraData: {}, tokenType: "bearer"})).unwrap()).response).toEqual(response);
    expect(await store.dispatch(register({email: "reader@example.com", password: "password", name: "reader", code: 123456})).unwrap()).toEqual(response);
    expect(store.getState()).toEqual({ui: {section: AuthSection.REGISTER}});
});

test("recovery returns the token to its caller without keeping it in Redux or switching sections", async () => {
    const store = configureStore({reducer});
    store.dispatch(setSection(AuthSection.FORGOT));
    jest.mocked(authClientApi.requestResetPasswordCode).mockResolvedValue({data: {success: true}} as never);
    jest.mocked(authClientApi.verifyResetPasswordCode).mockResolvedValue({data: {token: "reset-token"}} as never);
    jest.mocked(authClientApi.resetPassword).mockResolvedValue({data: {success: true}} as never);
    await store.dispatch(getResetPasswordCode("reader@example.com")).unwrap();
    expect((await store.dispatch(verifyResetPasswordCode({email: "reader@example.com", code: 123456})).unwrap()).data.token).toBe("reset-token");
    await store.dispatch(resetPassword({token: "reset-token", password: "new-password"})).unwrap();
    expect(authClientApi.resetPassword).toHaveBeenCalledWith("reset-token", "new-password");
    expect(store.getState()).toEqual({ui: {section: AuthSection.FORGOT}});
    store.dispatch(initialize());
    expect(store.getState()).toEqual({ui: {section: AuthSection.LOGIN}});
});

test("proxy routes expose the documented paths", () => {
    expect(authApiConfig["/auth/register/confirm"].POST?.url).toBe("/auth/register/confirm");
    expect(authApiConfig["/auth/reset-password/verify"].POST?.url).toBe("/auth/reset-password/verify");
    for (const path of ["/auth/register", "/auth/forgot", "/auth/recovery", "/auth/oauth/yandex", "/auth/verify"]) {
        expect(authApiConfig[path]).toBeUndefined();
    }
});
