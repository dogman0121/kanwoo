"use client"

import { clientFetch } from "@/lib/fetch/client-fetch.util";
import { AuthProfile } from "@/types/profile";

export type YandexOauthCredentials = {
    accessToken: string,
    expiresIn: string,
    extraData: Record<string, unknown>
    tokenType: "bearer" | "jwt"
}

export const authClientApi = {
    login: async (email: string, password: string) => {
        const response = await clientFetch.post<AuthProfile[]>("/auth/login", {
            body: JSON.stringify({email, password})
        }, {csrf: false, use_json: true});

        return response;
    },

    loginWithYandex: async (data: YandexOauthCredentials) => {
        const response = await clientFetch.post<AuthProfile[], {created: boolean}>("/auth/login/oauth/yandex", {
            body: JSON.stringify({
                access_token: data.accessToken,
                expires_in: data.expiresIn,
                extra_data: data.extraData,
                token_type: data.tokenType
            })
        }, {use_json: true, csrf: false})

        return response
    },

    register: async (code: number, name: string, email: string, password: string) => {
        const response = await clientFetch.post<AuthProfile[], {created: boolean}>("/auth/register/confirm", {
            body: JSON.stringify({code, name, email, password})
        }, {csrf: false, use_json: true})

        return response;
    },

    requestResetPasswordCode: async (email: string) => {
        return clientFetch.post<{success: boolean}>("/auth/reset-password/code", {
            body: JSON.stringify({email})
        }, {csrf: false, use_json: true})
    },

    verifyResetPasswordCode: async (email: string, code: number) => {
        return clientFetch.post<{token: string}>("/auth/reset-password/verify", {
            body: JSON.stringify({email, code})
        }, {csrf: false, use_json: true})
    },

    resetPassword: async (token: string, password: string) => {
        return clientFetch.post<{success: boolean}>("/auth/reset-password/confirm", {
            body: JSON.stringify({token, password})
        }, {csrf: false, use_json: true})
    },

    getProfiles: async () => {
        const response = await clientFetch.get<AuthProfile[]>('/profiles')

        return response
    },


    createProfile: async (name: string) => {
        const createForm = new FormData()

        createForm.append("name", name)

        return clientFetch.post<AuthProfile>("/profiles", {
            method: "POST",
            body: createForm
        })
    },

    chooseProfile: async (profileId: number) => {
        return clientFetch.put<{success: boolean}>("/profiles/me", {
            body: JSON.stringify({
                profile: profileId
            })
        }, {use_json: true})
    },

    getRegisterCode: async (email: string) => {
        return clientFetch.get(`/auth/register/code?email=${encodeURIComponent(email)}`)
    }
}
