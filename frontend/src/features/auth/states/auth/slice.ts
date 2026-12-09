import { authClientApi, YandexOauthCredentials } from "@/features/auth/api/client.api";
import { AuthSection } from "@/features/auth/types";
import { createAsyncThunk, createSlice, PayloadAction } from "@reduxjs/toolkit";
import { ApiError } from "@/lib/fetch/api-response.types";

function serializeError(error: unknown) {
    if (error instanceof ApiError) {
        return {code: error.code, detail: error.detail, message: error.message}
    }
    return error instanceof Error ? {message: error.message} : error
}

export interface AuthState {
    ui: {
        section: AuthSection
    }
}

const initialState: AuthState = {
    ui: {
        section: AuthSection.LOGIN
    }
}

export const login = createAsyncThunk(
    "auth/loginStatus",
    async (data: {email: string, password: string}, thunkAPI) => {
        const response = await authClientApi.login(data.email, data.password)

        return {
            response
        }
    }
)

export const loginWithYandex = createAsyncThunk(
    "auth/loginWithYandexStatus",
    async (data: YandexOauthCredentials, thunkAPI) => {
        const response = await authClientApi.loginWithYandex(data)

        return {
            response
        }
    }
)

export const register = createAsyncThunk(
    "auth/registerStatus",
    async (data: {code: number, email: string, password: string, name: string}, thunkAPI) => {
        const {code, email, password, name} = data

        try {
            const response = await authClientApi.register(code, name, email, password)

            return response
        } catch (e) {
            return thunkAPI.rejectWithValue(serializeError(e))
        }
    }
)

export const getRegisterCode = createAsyncThunk(
    "auth/getRegisterCode",
    async (email: string, thunkAPI) => {
        try { return await authClientApi.getRegisterCode(email) }
        catch (error) { return thunkAPI.rejectWithValue(serializeError(error)) }
    }
)

export const getResetPasswordCode = createAsyncThunk(
    "auth/getResetPasswordCode",
    async (email: string, thunkAPI) => {
        try {
            return await authClientApi.requestResetPasswordCode(email)
        }
        catch (error) {
            return thunkAPI.rejectWithValue(serializeError(error))
        }
    }
)

export const verifyResetPasswordCode = createAsyncThunk(
    "auth/verifyResetPasswordCode",
    async (data: {email: string, code: number}, thunkAPI) => {
        try {
            return await authClientApi.verifyResetPasswordCode(data.email, data.code)
        }
        catch (error) {
            return thunkAPI.rejectWithValue(serializeError(error))
        }
    }
)

export const resetPassword = createAsyncThunk(
    "auth/resetPassword",
    async (data: {token: string, password: string}, thunkAPI) => {
        try { return await authClientApi.resetPassword(data.token, data.password) }
        catch (error) { return thunkAPI.rejectWithValue(serializeError(error)) }
    }
)

export const createProfile = createAsyncThunk(
    "auth/createProfileStatus",
    async (data: {name: string}, thunkAPI) => {
        const {name} = data

        try {
            const response = await authClientApi.createProfile(name)

            return response
        } catch(e) {
            return thunkAPI.rejectWithValue(serializeError(e))
        }
    }
)

export const chooseProfile = createAsyncThunk(
    "auth/selectProfileStatus",
    async (profileId: number) => {
        const response = await authClientApi.chooseProfile(profileId)

        return {
            response: response
        }
    }
)

export const authSlice = createSlice({
    name: "auth",
    initialState,
    reducers: {
        initialize: (state) => {
            state.ui.section = AuthSection.LOGIN
        },
        setSection: (state, action: PayloadAction<AuthSection>) => {
            state.ui.section = action.payload
        }
    }
})

export const {setSection, initialize} = authSlice.actions

export type RootState = {
    auth: {authProcess: AuthState}
}

export const selectSection = (state: RootState) => state.auth.authProcess.ui.section
export default authSlice.reducer
