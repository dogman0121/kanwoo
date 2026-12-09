import "@testing-library/jest-dom";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { Provider } from "react-redux";
import Auth from "@/features/auth/components/Auth";
import Forgot from "@/features/auth/panels/utils/Forgot";
import Recovery from "@/features/auth/panels/utils/Recovery";
import reducer, { setSection } from "@/features/auth/states/auth/slice";
import { AuthSection } from "@/features/auth/types";

jest.mock("@/features/auth/components/Oauth", () => () => null);
function renderFlow() {
    const store = configureStore({reducer: {auth: combineReducers({authProcess: reducer})}});
    store.dispatch(setSection(AuthSection.FORGOT));
    const view = render(<Provider store={store}><Auth /></Provider>);
    return {store, ...view};
}
function reply(data: unknown) { return {json: async () => ({data})}; }
async function requestCode() {
    fireEvent.change(screen.getByLabelText(/Email/), {target: {value: "reader@example.com"}});
    fireEvent.click(screen.getByRole("button", {name: "Получить код"}));
    await screen.findByLabelText("Код из письма");
}
async function enterCode() {
    fireEvent.change(screen.getByLabelText("Код из письма"), {target: {value: "123456"}});
    await screen.findByRole("button", {name: "Восстановить"});
}
function submitPassword() {
    screen.getAllByPlaceholderText("Введите парооль").forEach(input => fireEvent.change(input, {target: {value: "new-password"}}));
    fireEvent.click(screen.getByRole("button", {name: "Восстановить"}));
}

afterEach(() => { jest.restoreAllMocks(); jest.useRealTimers(); });

test("the Auth entry completes recovery using the locally issued token", async () => {
    const fetchMock = jest.fn().mockResolvedValueOnce(reply({success: true}))
        .mockResolvedValueOnce(reply({token: "reset-token"})).mockResolvedValueOnce(reply({success: true}));
    global.fetch = fetchMock;
    const {store} = renderFlow();
    await requestCode();
    expect(fetchMock.mock.calls[0][0]).toBe("/api/auth/reset-password/code");
    await enterCode();
    expect(store.getState().auth.authProcess).toEqual({ui: {section: AuthSection.FORGOT}});
    expect(JSON.parse(fetchMock.mock.calls[1][1].body)).toEqual({email: "reader@example.com", code: 123456});
    submitPassword();
    await screen.findByText("Ваш пароль сброшен успешно");
    expect(fetchMock.mock.calls[2][0]).toBe("/api/auth/reset-password/confirm");
    expect(JSON.parse(fetchMock.mock.calls[2][1].body)).toEqual({token: "reset-token", password: "new-password"});
    expect(store.getState().auth.authProcess).toEqual({ui: {section: AuthSection.FORGOT}});
});

test("a request failure stays on email entry and shows the returned error", async () => {
    global.fetch = jest.fn().mockRejectedValue(new Error("offline"));
    renderFlow();
    fireEvent.change(screen.getByLabelText(/Email/), {target: {value: "reader@example.com"}});
    fireEvent.click(screen.getByRole("button", {name: "Получить код"}));
    await screen.findByText("Не удалось отправить код. Проверьте email и попробуйте снова.");
    expect(screen.queryByLabelText("Код из письма")).not.toBeInTheDocument();
});

test("an invalid OTP keeps the code panel and allows correcting the code", async () => {
    global.fetch = jest.fn().mockResolvedValueOnce(reply({success: true}))
        .mockResolvedValueOnce({json: async () => ({error: {code: "invalid_code"}})})
        .mockResolvedValueOnce(reply({token: "reset-token"}));
    renderFlow();
    await requestCode();
    fireEvent.change(screen.getByLabelText("Код из письма"), {target: {value: "111111"}});
    await screen.findByText("Не удалось подтвердить код. Проверьте код и срок его действия.");
    await waitFor(() => expect(screen.getByLabelText("Код из письма")).toBeEnabled());
    await enterCode();
});

test("an expired reset token shows an error and allows restarting", async () => {
    global.fetch = jest.fn().mockResolvedValueOnce(reply({success: true})).mockResolvedValueOnce(reply({token: "expired"}))
        .mockResolvedValueOnce({json: async () => ({error: {code: "token_expired"}})});
    renderFlow();
    await requestCode();
    await enterCode();
    submitPassword();
    await screen.findByText("Время действия сессии вышло. Попробуйте заново.");
    expect(screen.queryByText("Ваш пароль сброшен успешно")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByRole("button", {name: "Назад"})).toBeEnabled());
    fireEvent.click(screen.getByRole("button", {name: "Назад"}));
    expect(screen.getByLabelText(/Email/)).toHaveValue("");
});

test("resending displays failures and waits for a successful response before restarting the timer", async () => {
    jest.useFakeTimers();
    let completeResend!: (value: unknown) => void;
    const fetchMock = jest.fn().mockResolvedValueOnce(reply({success: true}))
        .mockRejectedValueOnce(new Error("offline"))
        .mockImplementationOnce(() => new Promise(resolve => { completeResend = resolve; }));
    global.fetch = fetchMock;
    renderFlow();
    await requestCode();
    await act(async () => { await jest.advanceTimersByTimeAsync(40000); });
    fireEvent.click(screen.getByRole("button", {name: "Отправить снова"}));
    await screen.findByText("Не удалось отправить код. Попробуйте снова.");
    fireEvent.click(screen.getByRole("button", {name: "Отправить снова"}));
    expect(screen.getByLabelText("Код из письма")).toBeDisabled();
    await act(async () => { completeResend(reply({success: true})); });
    expect(screen.getByRole("button", {name: "Отправить снова (40 сек.)"})).toBeDisabled();
    expect(screen.queryByText("Не удалось отправить код. Попробуйте снова.")).not.toBeInTheDocument();
});

test("unmounting recovery discards its email, token and step", async () => {
    global.fetch = jest.fn().mockResolvedValueOnce(reply({success: true})).mockResolvedValueOnce(reply({token: "secret"}));
    const {unmount} = renderFlow();
    await requestCode();
    await enterCode();
    unmount();
    renderFlow();
    expect(screen.getByLabelText(/Email/)).toHaveValue("");
    expect(screen.queryByRole("button", {name: "Восстановить"})).not.toBeInTheDocument();
});

test("panels treat any string, including an empty string, as failure", async () => {
    const onSubmit = jest.fn().mockResolvedValue("");
    const view = render(<Forgot onSubmit={onSubmit} />);
    fireEvent.change(screen.getByLabelText(/Email/), {target: {value: "reader@example.com"}});
    fireEvent.click(screen.getByRole("button", {name: "Получить код"}));
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("reader@example.com"));
    view.unmount();
    render(<Recovery onSubmit={onSubmit}/>);
    submitPassword();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledWith("new-password"));
    expect(screen.queryByText("Ваш пароль сброшен успешно")).not.toBeInTheDocument();
});
