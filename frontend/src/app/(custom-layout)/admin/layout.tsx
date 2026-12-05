import { notFound } from "next/navigation"
import AdminEditLayout from "@/features/admin/components/AdminEditLayout"
import { ApiError } from "@/lib/fetch/api-response.types"
import { profileServerApi } from "@/lib/fetch/features/profile/server.api"

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    
    const { data: profile } = await profileServerApi.getAuthProfile().catch(error => {
        if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
            notFound()
        }
        throw error
    })

    if (!(profile && profile.role >= 10)) notFound()

    return <AdminEditLayout profile={profile}>{children}</AdminEditLayout>
}
