import { HeroBlockMangaDetail } from "@/features/home/types/hero";
import { Box, Button, useTheme } from "@mui/material";
import { useRouter } from "next/navigation";
import useMainColor from "./useMainColor.hook";
import Link from "next/link";
import { routes, toHref } from "@/constants/routes/main.routes";

function MangaScreenMobile({
    detail
}: {
    detail: HeroBlockMangaDetail
}) {
    const theme = useTheme()
        
    const router = useRouter();

    return (
        <>
            <Box
                sx={{
                    position: "relative",
                    maxWidth: "100vw",
                    aspectRatio: "5/4",

                    boxSizing: "border-box",

                    p: "10px 10px 0",
                    
                    display: "flex",
                    flexDirection: "column",

                    background: `
                        linear-gradient(
                            rgba(${theme.vars?.palette.background.defaultChannel} / 0.2), 
                            rgba(${theme.vars?.palette.background.defaultChannel} / 1)), 
                        url('${detail.background}')
                    `,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat",
                    backgroundPositionY: "0"
                }}
            >
                <img
                    alt="manga_logo" 
                    style={{
                        margin: "0 auto",
                        maxWidth: "100%",
                        maxHeight: "100%"
                    }}
                    src={detail.logo}
                    />

                <img
                    alt="manga_name" 
                    src={detail.name}
                    style={{
                        position: "absolute",
                        bottom: "5px",
                        right: "50%",
                        width: "80%",
                        transform: "translateX(50%)"
                    }} 
                />  
            </Box>
            <Box
                sx={{
                    px: "10px"
                }}
            >
                <Button 
                    variant="contained"
                    color="primary"
                    sx={{
                        width: "100%",
                        height: "35px"
                    }}
                    onClick={() => router.push(`/manga/${detail.slug}`)}
                >
                    Читать
                </Button>
            </Box>
        </>
    )
}

function MangaScreenDesktop({
    detail
}: {
    detail: HeroBlockMangaDetail
}) {
    const {color: mainColor} = useMainColor(detail.background)

    return (
        <Box
            sx={{
                position: "relative",
                height: "100%"
            }}
        >
            <Box
                sx={{
                    height: "100%",
                    width: "100%",
                    display: "flex",
                    justifyContent: "center",
                    background: `url('${detail.background}')`,
                    backgroundSize: "cover",
                    backgroundPosition: "center",
                    backgroundRepeat: "no-repeat",
                    backgroundPositionY: "0"
                }}
            >
                <img alt="Logo" src={detail.logo} style={{padding: "20px 0 0"}}/>
            </Box>
            <Box
                sx={{
                    position: "absolute",
                    left: 0,
                    top: 0,
                    background: `
                        linear-gradient(rgba(0, 0, 0, 0) 60%, rgba(${mainColor?.[0]}, ${mainColor?.[1]}, ${mainColor?.[2]}, 0.8) 100%)
                    `,
                    width: "100%",
                    height: "100%"
                }}
            >
            </Box>  
            <Box
                sx={{
                    position: "absolute",
                    left: "50%",
                    transform: "translateX(-50%)",
                    bottom: "20px",
                    height: "50%",
                    width: "80%",

                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center"
                }}
            >
                <img
                    alt=""
                    src={detail.name} 
                    style={{
                        minHeight: 0,
                        width: "100%",
                        objectFit: "contain",
                        flex: "1 1 0",
                    }}      
                />
                <Button
                    LinkComponent={Link}
                    href={toHref(routes.manga.item, {slug: detail.slug})}
                    variant="contained"
                    color="primary"
                    sx={{
                        width: "250px",
                        flexShrink: 0
                    }}
                >
                    Читать
                </Button>
            </Box>
        </Box>
    )
}

export default function MangaScreen({
    mobile = false,
    detail
}: {
    mobile?: boolean,
    detail: HeroBlockMangaDetail
}) {

    if (mobile)
        return <MangaScreenMobile detail={detail} />

    return (
        <MangaScreenDesktop detail={detail}/>
    )
}