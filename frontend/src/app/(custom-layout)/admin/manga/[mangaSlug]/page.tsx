import EditMangaPage from "@/features/admin/pages/EditMangaPage"

export default async function Page({ params }: { params: Promise<{ mangaSlug: string }> }) {
    const { mangaSlug } = await params
    return <EditMangaPage slug={mangaSlug} />
}
