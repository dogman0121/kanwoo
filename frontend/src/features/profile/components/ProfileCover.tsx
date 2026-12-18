import { Box, Paper, type PaperProps } from "@mui/material"

export default function ProfileCover({ src, imageAlt = "", children, sx = {}, ...props }: PaperProps & {
    src?: string | null
    imageAlt?: string
}) {
    return (
        <Paper
            {...props}
            sx={[
                {
                    aspectRatio: "9 / 2",
                    overflow: "hidden",
                    borderRadius: 2,
                },
                ...(Array.isArray(sx) ? sx : [sx])
            ]}>
            {src && (
                <Box
                    component="img"
                    alt={imageAlt}
                    src={src}
                    sx={{
                        display: "block",
                        width: "100%",
                        height: "100%",
                        objectFit: "cover"
                    }}
                />
            )}
            {children}
        </Paper>
    )
}
