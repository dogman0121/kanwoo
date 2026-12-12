import NotificationsPage from "@/features/notifications/pages/NotificationsPage"
export default async function Page({ searchParams }: { searchParams: Promise<{ viewport?: string }> }) {
    const { viewport } = await searchParams
    
    return <NotificationsPage desktop={viewport === "desktop"} />
}
