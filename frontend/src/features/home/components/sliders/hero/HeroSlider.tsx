"use client"

import { selectDeviceType } from "@/features/global/states/app/slice"
import { useAppDispatch, useAppSelector } from "@/lib/state/hooks"
import { RefObject, useEffect } from "react"
import { selectBlockByHash } from "@/features/home/states/home-page/slice"
import DesktopHeroSliderSkeleton from "./skeleton/HeroSkeletonDesktop"
import MobileHeroSliderSkeleton from "./skeleton/HeroSkeletonMobile"
import { Box, Paper } from "@mui/material"
import { HeroBlock, HeroBlockType } from "@/features/home/types/hero"
import { Swiper, SwiperSlide } from 'swiper/react';
import "swiper/css"
import "swiper/css/navigation"
import "swiper/css/effect-fade"
import "swiper/css/autoplay"
import "swiper/css/pagination"
import { Navigation, EffectFade, Autoplay, Pagination } from 'swiper/modules';
import { v4 } from "uuid"
import MangaScreen from "./screens/manga/MangaScreen"


export default function HeroSlider({
    hash,
    ref
}: {
    hash: string,
    ref?: RefObject<HTMLDivElement | null>
}) {
    const deviceType = useAppSelector(selectDeviceType)

    const block = useAppSelector((state) => selectBlockByHash(state, hash))

    const mobile = deviceType == "mobile"

    if (block?.status != "loaded" || !block?.data) {
        return (
            <Box ref={ref}>
                {deviceType == "desktop" && (
                    <DesktopHeroSliderSkeleton />
                )}
                {deviceType != "desktop" && (
                    <MobileHeroSliderSkeleton />
                )}
            </Box>
        )
    }
    
    return (
        <Paper ref={ref}>
            <Box
                component={Swiper}
                modules={[Navigation, EffectFade, Pagination, Autoplay]}
                pagination={{ 
                    clickable: true 
                }}
                speed={800}
                effect={"fade"}
                slidesPerView={1}
                loop
                allowTouchMove={false}
                autoplay={{ delay: 5000 }}
                sx={[
                    (theme) => ({
                        height: "100%",

                        "& .swiper-pagination-bullet": {
                            bgcolor: `${theme.palette.secondary.main}`,
                            opacity: "1",
                            width: "25px",
                            height: "8px",
                            borderRadius: "8px" 
                        },
                        "& .swiper-pagination-bullet-active": {
                            bgcolor: theme.palette.primary.main,
                            width: "40px"
                        },
                    }),
                    {
                        ...(mobile && {
                            position: "relative",
                            maxWidth: "100vw",
                            paddingBottom: "30px",

                            "& .swiper-pagination-bullets": {
                                width: "100%",
                                bottom: "0",
                            },
                        })
                    },
                    {
                        ...(!mobile && {
                            position: "relative",
                            width :"100%",
                            aspectRatio: "3/1",
                            
                            "& .swiper-pagination-bullets": {
                                display: "flex",
                                justifyContent: "end",
                                bottom: "10%",
                                left: "auto",
                                right: "10%"
                            },
                        })
                    }
                ]}
            >
                <Swiper
                    style={{ height: "100%" }}
                    modules={[Navigation, EffectFade, Pagination, Autoplay]}
                    pagination={{ 
                        clickable: true 
                    }}
                    speed={800}
                    effect={"fade"}
                    slidesPerView={1}
                    loop
                    allowTouchMove={false}
                    autoplay={{ delay: 5000 }}
                >
                    {(block.data as HeroBlock).data.map(slide => (
                        <SwiperSlide key={`hero_${slide.type}_${v4()}`}>
                            {slide.type == HeroBlockType.MANGA && (
                                <MangaScreen detail={slide.detail} mobile={mobile}/>
                            )}
                        </SwiperSlide>
                    ))}
                </Swiper>
            </Box>
        </Paper>
    )
}