import React from "react"
import Page from "@/app/(default-layout)/profiles/[slug]/page"
import { profileServerApi } from "@/lib/fetch/features/profile/server.api"
import { notFound } from "next/navigation"
import ProfileDesktopPage from "@/features/profile/pages/ProfileDesktopPage"
import ProfileMobilePage from "@/features/profile/pages/ProfileMobilePage"

jest.mock("@/lib/fetch/features/profile/server.api", () => ({ profileServerApi: { getProfilePage: jest.fn() } }))
jest.mock("next/navigation", () => ({ notFound: jest.fn(() => { throw new Error("Not found") }) }))
jest.mock("@/features/profile/pages/ProfileDesktopPage", () => ({ __esModule: true, default: jest.fn() }))
jest.mock("@/features/profile/pages/ProfileMobilePage", () => ({ __esModule: true, default: jest.fn() }))

const profile = { id: 7, slug: "author", name: "Author" }
const profileContext = { viewer: { is_subscribed: true } }

beforeEach(() => jest.clearAllMocks())

test.each(["desktop", "mobile", undefined])("selects the profile page for viewport %s", async viewport => {
    jest.mocked(profileServerApi.getProfilePage).mockResolvedValue({ data: { profile }, context: { profile: profileContext } } as never)
    const result = await Page({ params: Promise.resolve({ slug: "author" }), searchParams: Promise.resolve({ viewport: viewport as string }) })
    expect(profileServerApi.getProfilePage).toHaveBeenCalledWith("author")
    expect(result.type).toBe(viewport === "desktop" ? ProfileDesktopPage : ProfileMobilePage)
    expect(result.props).toEqual({ profile, profileContext })
})

test("returns not found when the profile is absent", async () => {
    jest.mocked(profileServerApi.getProfilePage).mockResolvedValue({ data: { profile: null }, context: {} } as never)
    await expect(Page({ params: Promise.resolve({ slug: "missing" }), searchParams: Promise.resolve({ viewport: "desktop" }) })).rejects.toThrow("Not found")
    expect(notFound).toHaveBeenCalled()
})
