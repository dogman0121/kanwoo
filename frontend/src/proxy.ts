import { NextRequest, NextResponse, userAgent } from "next/server"
import * as jose from "jose"

function cleanAuthCredentials(request: NextRequest, headers: Headers) {
    headers.delete("X-CSRF-TOKEN")

    const authCookies = [
        "access_token_cookie",
        "refresh_token_cookie",
        process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME || "csrf_access_token",
        process.env.NEXT_PUBLIC_CSRF_REFRESH_COOKIE_NAME || "csrf_refresh_token",
        process.env.AUTH_PROFILE_COOKIE_NAME || "auth_profile_id",
    ]
    request.cookies.delete(authCookies)

    const remainingCookies = request.cookies.toString()
    if (remainingCookies) {
        headers.set("cookie", remainingCookies)
    } else {
        headers.delete("cookie")
    }

    return [
        "access_token_cookie=;max-age=-1;",
        "csrf_access_token=;max-age=-1;",
        "csrf_refresh_token=;max-age=-1;",
        "refresh_token_cookie=;max-age=-1;",
    ]
}

export async function proxy(request: NextRequest) {
    const { pathname } = request.nextUrl

    let response: NextResponse

    const headers = new Headers(request.headers)
    let setCookieHeaders: string[] = []

    // При обоновлении токена отключаем middleware 
    if (pathname.includes("/auth/refresh")) {
        return NextResponse.next()
    }

    // Получаем токен
    const accessTokenCookie = request.cookies.get("access_token_cookie")
    if (accessTokenCookie != undefined) {
        try {
            // Получаем дату истечения jwt-токена
            const exp = jose.decodeJwt(accessTokenCookie.value).exp

            // Если токен истек
            if (exp && exp * 1000 < Date.now()) {
                const csrfRefreshToken = request.cookies.get(process.env.NEXT_PUBLIC_CSRF_REFRESH_COOKIE_NAME || "")?.value

                // Запрос на обновление токена
                const refreshResponse = await fetch(new URL("/api/auth/refresh", request.url), {
                    method: "POST",
                    headers: {
                        ...request.headers,
                        "X-CSRF-TOKEN": csrfRefreshToken || "",
                        "Cookie": request.cookies.toString(),
                    },
                })

                // Проверяем успшность запроса
                if (refreshResponse.ok) {
                    setCookieHeaders = refreshResponse.headers.getSetCookie()

                    for (const cookieHeader of setCookieHeaders) {
                        const [part] = cookieHeader.split(";")
                        const splitIdx = part.indexOf("=")
                        if (splitIdx != -1) {
                            const name = part.slice(0, splitIdx).trim()
                            const value = part.slice(splitIdx + 1).trim()

                            request.cookies.set(name, value)
                        }
                    }
                    headers.set("cookie", request.cookies.toString())

                    if (["POST", "PUT", "DELETE", "PATCH"].includes(request.method)) {
                        const newCSRF = request.cookies.get(process.env.NEXT_PUBLIC_CSRF_ACCESS_COOKIE_NAME || "")?.value

                        if (newCSRF) 
                            headers.set("X-CSRF-TOKEN", newCSRF)
                    }
                } else {
                    const refreshResponseJson = await refreshResponse.json()

                    if (
                        'error' in refreshResponseJson && 
                        (refreshResponseJson.error?.code == "invalid_token" ||
                            refreshResponseJson.error?.code == "token_expired"
                        )
                    )
                        setCookieHeaders = cleanAuthCredentials(request, headers)
                }
            }
        } catch (e) {
            console.error(e)
        }
    }

    if (!pathname.startsWith("/api")) {
        const url = request.nextUrl.clone()
        const { device } = userAgent(request)
        const viewport = device.type || "desktop"

        url.searchParams.set("viewport", viewport)

        response = NextResponse.rewrite(url, {
            request: { headers },
        })

        response.headers.set("X-Device-Type", viewport)
    } else {
        response = NextResponse.next({
            request: { headers },
        })
    }

    if (setCookieHeaders.length > 0) {
        setCookieHeaders.forEach((cookie) => {
            response.headers.append("Set-Cookie", cookie)
        })
    }

    return response
}

// Конфигурация матчера (оптимизация производительности)
export const config = {
    matcher: [
        /*
         * Исключаем:
         * 1. /api/auth/refresh (чтобы не было рекурсии на уровне Next.js)
         * 2. /_next (статика и чанки)
         * 3. изображения, фавиконки и т.д.
         */
        "/((?!api/auth/refresh|_next/static|_next/image|favicon.ico|.*\\..*).*)",
    ],
}
