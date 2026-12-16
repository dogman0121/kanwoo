import { render, screen } from "@testing-library/react"
import Poster from "@/features/manga/components/ui/Poster"
import nextConfig from "../../next.config"
import { matchRemotePattern } from "next/dist/shared/lib/match-remote-pattern"

test.each([64, "64px"])("sets image dimensions for width %s", width => {
    render(<Poster width={width} src="/poster.jpg" />)
    const image = screen.getByRole("img")
    expect(image.getAttribute("width")).toBe("64")
    expect(image.getAttribute("height")).toBe("96")
    expect(image.style.width).toBe("64px")
})

test.each([undefined, "100%", "calc(100px * 0.8)"])("fills a proportional container for width %s", width => {
    render(<Poster width={width} src="/poster.jpg" sizes="50vw" style={{ position: "absolute", bottom: "50%" }} />)
    const image = screen.getByRole("img")
    expect(image.getAttribute("data-nimg")).toBe("fill")
    expect(image.getAttribute("sizes")).toBe("50vw")
    expect(image.parentElement?.style.width).toBe(width?.startsWith("calc") ? "calc(80px)" : width || "100%")
    expect(image.parentElement?.style.aspectRatio).toBe("2/3")
    expect(image.parentElement?.style.position).toBe("absolute")
    expect(image.parentElement?.style.bottom).toBe("50%")
})

test("renders the placeholder without a source", () => {
    render(<Poster width={64} />)
    expect(screen.queryByRole("img")).toBeNull()
    expect(screen.getByTestId("NoPhotographyRoundedIcon")).toBeTruthy()
})

test("allows signed production poster URLs and rejects other buckets and hosts", () => {
    const pattern = nextConfig.images!.remotePatterns![0]
    const url = new URL("https://storage.yandexcloud.net/kanwoo-media-prod/manga/poster.jpg?X-Amz-Signature=example")
    expect(matchRemotePattern(pattern, url)).toBe(true)
    url.pathname = "/another-bucket/manga/poster.jpg"
    expect(matchRemotePattern(pattern, url)).toBe(false)
    url.hostname = "example.com"
    expect(matchRemotePattern(pattern, url)).toBe(false)
})
