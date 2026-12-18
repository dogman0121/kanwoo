import { Box } from "@mui/material"
import ProfileAvatarInput from "./ProfileAvatarInput"
import ProfileCoverInput from "./ProfileCoverInput"

type ProfileImageField = {
    value: File | string | null
    onChange: (value: File | null) => void
}

export default function ProfileArtworkInput({ cover, avatar }: {
    cover: ProfileImageField
    avatar: ProfileImageField
}) {
    return (
        <Box>
            <ProfileCoverInput {...cover} />
            <ProfileAvatarInput
                {...avatar}
                accept="image/jpeg,image/png,image/webp"
                maxFileSize={4 * 1024 * 1024}
                avatarSx={{
                    position: "relative",
                    mt: { xs: "-24px", md: "-32px", lg: "-48px" },
                    border: "3px solid",
                    borderColor: "background.paper",
                }}
            />
        </Box>
    )
}
