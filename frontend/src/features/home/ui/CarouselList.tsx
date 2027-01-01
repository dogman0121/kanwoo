import { Swiper, SwiperSlide, type SwiperProps } from "swiper/react";
import { FreeMode, Navigation } from "swiper/modules";
import "swiper/css"
import "swiper/css/free-mode"
import "swiper/css/mousewheel"
import "swiper/css/navigation"
import { Children, RefObject } from "react";
import { Stack } from "@mui/material";

type Props = {
    prevButtonRef: RefObject<HTMLElement | null>,
    nextButtonRef: RefObject<HTMLElement | null>,
    children?: React.ReactNode,
    breakpoints?: SwiperProps["breakpoints"]
}

export default function CarouselList({
    children,
    prevButtonRef,
    nextButtonRef,
    breakpoints
}: Props) {

    return (
        <Swiper
            modules={[FreeMode, Navigation]}
            navigation={{
                enabled: true,
                nextEl: nextButtonRef.current,
                prevEl: prevButtonRef.current,
                disabledClass: "Mui-disabled"
            }}
            draggable={true}
            breakpoints={breakpoints ?? {
                0: {
                    slidesPerView: 3.2,
                    spaceBetween: 10,
                },
                480: {
                    slidesPerView: 4.2,
                    spaceBetween: 12,
                },
                640: {
                    slidesPerView: 5.2,
                    spaceBetween: 12,
                },
                768: {
                    slidesPerView: 6.2,
                    spaceBetween: 16,
                },
                880: {
                    slidesPerView: 6.2,
                    spaceBetween: 16,
                },
                1024: {
                    slidesPerView: 8.2,
                    spaceBetween: 16,
                },
            }}
            style={{
                width: "100%",
            }}
        >
            <Stack
                direction="row"
                spacing={2}
            >
                {Children.map(children, c => (
                    <SwiperSlide>
                        {c}
                    </SwiperSlide>
                ))}
            </Stack>
        </Swiper>
    )
}