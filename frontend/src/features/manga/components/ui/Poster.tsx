import { Box, Paper } from "@mui/material"
import NoPhotographyRoundedIcon from "@mui/icons-material/NoPhotographyRounded"
import Image from "next/image"

export interface PosterProps {
    width?: string | number,
    src?: string, 
    sizes?: string,
    style?: React.CSSProperties
}

export default function Poster({
    src, 
    width,
    sizes,
    style
}: PosterProps) {

    const computedWidth = width || "100%"
    const pixelWidth = typeof computedWidth === "number"
        ? computedWidth
        : /^\d+(?:\.\d+)?px$/.test(computedWidth)
            ? Number.parseFloat(computedWidth)
            : undefined
    const imageWidth = pixelWidth && Number.isFinite(pixelWidth) && pixelWidth > 0
        ? Math.max(1, Math.round(pixelWidth))
        : undefined

    return (
        <>
            {src ?
                imageWidth 
                ? 
                <Image
                    width={imageWidth}
                    height={Math.round(imageWidth * 1.5)}
                    sizes={sizes}
                    draggable={false}
                    src={src}
                    alt="poster"
                    style={{
                        aspectRatio: "2/3",
                        borderRadius: "6% / 4%",
                        width: computedWidth,
                        ...style
                    }} 
                /> : 
                <Box
                    component="span"
                    style={{
                        display: "inline-block",
                        position: "relative",
                        aspectRatio: "2/3",
                        width: computedWidth,
                        borderRadius: "6% / 4%",
                        ...style
                    }}
                >
                    <Image
                        fill
                        sizes={sizes || "100vw"}
                        draggable={false}
                        src={src}
                        alt="poster"
                        style={{ borderRadius: "inherit" }}
                    />
                </Box>
                :
                <Paper
                    elevation={1}
                    sx={{
                        boxSizing: "border-box",
                        aspectRatio: "2/3",
                        position: "relative",
                        borderRadius: "6% / 4%",
                        border: "1px solid",
                        //borderStyle: "dashed",
                        borderColor: "divider",

                        minWidth: width || "100%",
                        ...style
                    }}
                >
                    <NoPhotographyRoundedIcon 
                        sx={{
                            width: "20%",
                            height: "20%",
                            position: "absolute",
                            left: "50%",
                            top: "50%",
                            transform: "translate(-50%, -50%)"
                        }}
                    />
                </Paper>
            }
        </>
    )
}
