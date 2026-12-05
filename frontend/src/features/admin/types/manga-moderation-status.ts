import { Profile } from "@/features/profile/types/profile.type"

export enum ModerationStatusTypeEnum {
    APPROVED = 1,
    REJECTED = 2,
    WAITING = 3
}

export default interface AdminMangaModerationStatus {
    id: number,
    message: string,
    status_type: {id: number, name: string}
    date: string,
    created_at: string
    creator: Profile
}