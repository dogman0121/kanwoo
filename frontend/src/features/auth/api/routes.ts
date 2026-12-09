import { ApiConfig } from "@/lib/api/api-config.type";

export const authApiConfig: ApiConfig = {
    "/auth/register/confirm": {
        POST: {mode: "proxy", url: "/auth/register/confirm"}
    },
    "/auth/register/code": {
        GET: {mode: "proxy", url: "/auth/register/code"}
    },
    "/auth/login": {
        POST: {mode: "proxy", url: "/auth/login"}
    },
    "/auth/login/oauth/yandex": {
        POST: {mode: "proxy", url: "/auth/login/oauth/yandex"}
    },
    "/auth/reset-password/code": {
        POST: {mode: "proxy", url: "/auth/reset-password/code"}
    },
    "/auth/reset-password/verify": {
        POST: {mode: "proxy", url: "/auth/reset-password/verify"}
    },
    "/auth/reset-password/confirm": {
        POST: {mode: "proxy", url: "/auth/reset-password/confirm"}
    },
    "/auth/logout": {
        POST: {mode: "proxy", url: "/auth/logout"}
    },
    "/auth/refresh": {
        POST: {mode: "proxy", url: "/auth/refresh"}
    },
    "/auth/change-password": {
        PUT: {mode: "proxy", url: "/auth/change-password"}
    },
}
