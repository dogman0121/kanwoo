import CatalogPageMobile from "@/features/catalog/pages/CatalogPageMobile";
import CatalogPageDesktop from "@/features/catalog/pages/CatalogPageDesktop";

export async function generateMetadata() {
    return {
        title: "Каталог | kanwoo",
        description: "Каталог манги, манхвы и комиксов."
    }
}

export default async function Page({
    searchParams
}: {
    searchParams: Promise<{ [key: string]: string | string[] | undefined, viewport: string }>
}) {
    const { viewport } = await searchParams;

    return (
        <>
            {viewport == "mobile" ?
                <CatalogPageMobile />
                :
                <CatalogPageDesktop />
            }
        </>
    )
}