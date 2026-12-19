import "@testing-library/jest-dom";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import Auth from "@/features/auth/components/Auth";
import reducer, { setSection } from "@/features/auth/states/auth/slice";
import profileReducer from "@/features/auth/states/auth-profile/auth-profile.slice";
import appReducer from "@/features/global/states/app/slice";
import { authClientApi } from "@/features/auth/api/client.api";
import { AuthSection } from "@/features/auth/types";
import { ApiError } from "@/lib/fetch/api-response.types";
import { YandexOauthResponse } from "@/lib/yandex-oauth/YandexOauthScript";

jest.mock("@/features/auth/api/client.api", () => ({authClientApi: {
    login: jest.fn(), loginWithYandex: jest.fn(), register: jest.fn(),
    getRegisterCode: jest.fn(), chooseProfile: jest.fn(), createProfile: jest.fn()
}}));
jest.mock("@/features/profile/hooks/use-slug-validator.hook", () => ({
    __esModule: true, default: () => ({validate: async () => true, validating: false})
}));
jest.mock("@/features/auth/components/Oauth", () => ({
    __esModule: true,
    default: ({onYandexAuth}: {onYandexAuth: (data: YandexOauthResponse) => void}) =>
        <button type="button" onClick={() => onYandexAuth({access_token: "oauth", token_type: "bearer", expires_in: "", extraData: {}, cid: "test"})}>OAuth</button>
}));

const profile = {id: 7, name: "Reader", slug: "reader", avatar: ""};
const createdProfile = {...profile, id: 8, name: "Second", slug: "second"};

beforeEach(() => {
    jest.clearAllMocks();
    jest.mocked(authClientApi.chooseProfile).mockResolvedValue({data: {success: true}} as never);
    jest.mocked(authClientApi.getRegisterCode).mockResolvedValue({data: {success: true}} as never);
    jest.mocked(authClientApi.createProfile).mockResolvedValue({data: createdProfile} as never);
});

function renderAuth(section = AuthSection.LOGIN) {
    const store = configureStore({reducer: {
        auth: combineReducers({authProcess: reducer, authProfile: combineReducers({profile: profileReducer})}),
        global: combineReducers({app: appReducer})
    }});
    store.dispatch(setSection(section));
    const onSuccess = jest.fn();
    render(<Provider store={store}><Auth onLogin={onSuccess} onRegister={onSuccess}/></Provider>);
    return {store, onSuccess};
}

function enterCredentials() {
    fireEvent.change(screen.getByLabelText("Почта"), {target: {value: "reader@example.com"}});
    fireEvent.change(screen.getByPlaceholderText("Введите парооль"), {target: {value: "password"}});
}

async function beginRegistration() {
    fireEvent.change(screen.getByLabelText("Имя профиля"), {target: {value: "Иван Петров"}});
    enterCredentials();
    fireEvent.click(screen.getByRole("button", {name: "Зарегистрироваться"}));
    await screen.findByLabelText("Код из письма");
}

test.each(["password", "oauth"])("%s login completes only after a successful profile selection", async method => {
    jest.mocked(authClientApi.login).mockResolvedValue({data: [profile]} as never);
    jest.mocked(authClientApi.loginWithYandex).mockResolvedValue({data: [profile], metadata: {created: true}} as never);
    const {store, onSuccess} = renderAuth();
    if (method === "password") {
        enterCredentials();
        fireEvent.click(screen.getByRole("button", {name: "Войти"}));
    } else {
        fireEvent.click(screen.getByRole("button", {name: "OAuth"}));
    }
    await screen.findByText("Выбор профиля");
    expect(onSuccess).not.toHaveBeenCalled();
    jest.mocked(authClientApi.chooseProfile).mockRejectedValueOnce(new Error("offline"));
    fireEvent.click(screen.getByRole("button", {name: "Reader"}));
    await screen.findByText("Не удалось выбрать профиль. Попробуйте ещё раз.");
    expect(onSuccess).not.toHaveBeenCalled();
    expect(store.getState().auth.authProfile.profile.profile).toBeUndefined();
    await waitFor(() => expect(screen.getByRole("button", {name: "Reader"})).not.toHaveAttribute("aria-disabled", "true"));
    await act(async () => { fireEvent.click(screen.getByRole("button", {name: "Reader"})); });
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(store.getState().auth.authProfile.profile.profile).toEqual(profile);
    expect(store.getState().auth.authProcess).toEqual({ui: {section: AuthSection.LOGIN}});
});

test("login without profiles creates one and then offers it for selection", async () => {
    jest.mocked(authClientApi.login).mockResolvedValue({data: []} as never);
    const {onSuccess} = renderAuth();
    enterCredentials();
    fireEvent.click(screen.getByRole("button", {name: "Войти"}));
    await screen.findByText("Создание профиля");
    fireEvent.change(screen.getByLabelText("Имя профиля"), {target: {value: "Second"}});
    fireEvent.click(screen.getByRole("button", {name: "Создать"}));
    await screen.findByRole("button", {name: "Second"});
    expect(onSuccess).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name: "Second"}));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
});

test("new registration synchronizes its automatically selected profile before completion", async () => {
    jest.mocked(authClientApi.register).mockResolvedValue({data: [profile], metadata: {created: true}} as never);
    const {store, onSuccess} = renderAuth(AuthSection.REGISTER);
    await beginRegistration();
    fireEvent.change(screen.getByLabelText("Код из письма"), {target: {value: "123456"}});
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
    expect(store.getState().auth.authProfile.profile.profile).toEqual(profile);
    expect(authClientApi.chooseProfile).not.toHaveBeenCalled();
    expect(authClientApi.register).toHaveBeenCalledWith(123456, "Иван Петров", "reader@example.com", "password");
});

test("password linking reuses profile creation and preserves the existing list", async () => {
    jest.mocked(authClientApi.register).mockResolvedValue({data: [profile], metadata: {created: false}} as never);
    const {onSuccess} = renderAuth(AuthSection.REGISTER);
    await beginRegistration();
    fireEvent.change(screen.getByLabelText("Код из письма"), {target: {value: "123456"}});
    await screen.findByText("Выбор профиля");
    expect(onSuccess).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", {name: "Создать"}));
    fireEvent.change(screen.getByLabelText("Имя профиля"), {target: {value: "Second"}});
    fireEvent.click(screen.getByRole("button", {name: "Создать"}));
    await screen.findByRole("button", {name: "Second"});
    expect(screen.getByRole("button", {name: "Reader"})).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", {name: "Second"}));
    await waitFor(() => expect(onSuccess).toHaveBeenCalledTimes(1));
});

test("a failed registration code request stays on registration and displays its error", async () => {
    jest.mocked(authClientApi.getRegisterCode).mockRejectedValue(new ApiError("email_exists", {}));
    renderAuth(AuthSection.REGISTER);
    fireEvent.change(screen.getByLabelText("Имя профиля"), {target: {value: "reader"}});
    enterCredentials();
    fireEvent.click(screen.getByRole("button", {name: "Зарегистрироваться"}));
    await screen.findByText("Данная почта занята. Попробуйте другую.");
    expect(screen.queryByLabelText("Код из письма")).not.toBeInTheDocument();
});

test.each(["", "   "])("registration rejects a blank profile name %s before requesting a code", async name => {
    renderAuth(AuthSection.REGISTER);
    fireEvent.change(screen.getByLabelText("Имя профиля"), {target: {value: name}});
    enterCredentials();
    fireEvent.click(screen.getByRole("button", {name: "Зарегистрироваться"}));
    await screen.findByText("Введите имя профиля");
    expect(authClientApi.getRegisterCode).not.toHaveBeenCalled();
});
