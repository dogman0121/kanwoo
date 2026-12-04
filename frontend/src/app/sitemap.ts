import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;

    if (!siteUrl) {
        throw new Error("NEXT_PUBLIC_SITE_URL is required to generate the sitemap");
    }

    return [{ url: new URL("/", siteUrl).href }];
}
